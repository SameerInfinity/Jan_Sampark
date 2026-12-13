import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/auth/auth_controller.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/json.dart';
import '../../../core/utils/validators.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/buttons.dart';
import '../../../core/widgets/form_fields.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/pills.dart';
import '../../../core/widgets/segmented.dart';
import '../../../core/widgets/states.dart';
import '../../public/data/public_api.dart';
import '../../public/ui/locality_picker.dart';
import '../data/login_flow.dart';

enum _Role { citizen, student }

/// Sign in, step 3 for a new number: the account details.
class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _name = TextEditingController();
  final _address = TextEditingController();
  final _pincode = TextEditingController();
  final _email = TextEditingController();
  final _institution = TextEditingController();
  final _course = TextEditingController();
  final _qualification = TextEditingController();
  final _gradYear = TextEditingController();
  final _skills = TextEditingController();
  final _interests = TextEditingController();

  _Role _role = _Role.citizen;
  Locality? _locality;
  String? _gender;
  DateTime? _dob;
  int _year = 1;
  bool _consent = false;
  bool _busy = false;

  /// Field key (as the server names it) → message.
  Map<String, String> _errors = const <String, String>{};
  String? _formError;

  @override
  void dispose() {
    for (final c in [
      _name,
      _address,
      _pincode,
      _email,
      _institution,
      _course,
      _qualification,
      _gradYear,
      _skills,
      _interests,
    ]) {
      c.dispose();
    }
    super.dispose();
  }

  bool get _isStudent => _role == _Role.student;

  /// Students may skip the address; if they start it, it must be complete.
  bool get _sendCitizen =>
      !_isStudent || _locality != null || _address.text.trim().isNotEmpty || _pincode.text.trim().isNotEmpty;

  Map<String, String> _validate(S s) {
    final e = <String, String>{};
    if (!Valid.length(_name.text, 2, 120)) e['name'] = s.errNameLength;
    if (_sendCitizen) {
      if (_locality == null) e['citizen.localityId'] = s.errLocalityRequired;
      if (!Valid.length(_address.text, 5, 300)) e['citizen.address'] = s.errAddressLength;
      final pin = _pincode.text.trim();
      if (pin.isNotEmpty && !Valid.pincode(pin)) e['citizen.pincode'] = s.errPincode;
    }
    if (_isStudent) {
      if (!Valid.email(_email.text)) e['student.email'] = s.errEmail;
      if (!Valid.length(_institution.text, 2, 200)) e['student.institution'] = s.errRequired;
      if (!Valid.length(_course.text, 2, 120)) e['student.course'] = s.errRequired;
      if (!Valid.length(_qualification.text, 2, 80)) e['student.qualification'] = s.errRequired;
      final grad = _gradYear.text.trim();
      if (grad.isNotEmpty) {
        final y = int.tryParse(grad);
        if (y == null || y < 2000 || y > 2040) e['student.graduationYear'] = s.errGradYear;
      }
    }
    if (!_consent) e['consent'] = s.errConsent;
    return e;
  }

  Json _payload(String token) {
    final lang = ref.read(localeControllerProvider);
    final payload = <String, dynamic>{
      'registrationToken': token,
      'name': _name.text.trim(),
      'role': _isStudent ? 'STUDENT' : 'CITIZEN',
      'language': lang.serverCode,
      'consent': true,
    };
    final locality = _locality;
    if (_sendCitizen && locality != null) {
      final pin = _pincode.text.trim();
      final dob = _dob;
      payload['citizen'] = <String, dynamic>{
        'localityId': locality.id,
        'address': _address.text.trim(),
        if (pin.isNotEmpty) 'pincode': pin,
        if (_gender != null) 'gender': _gender,
        if (dob != null) 'dateOfBirth': isoDay(dob),
      };
    }
    if (_isStudent) {
      final grad = int.tryParse(_gradYear.text.trim());
      payload['student'] = <String, dynamic>{
        'email': _email.text.trim(),
        'institution': _institution.text.trim(),
        'course': _course.text.trim(),
        'qualification': _qualification.text.trim(),
        'yearOfStudy': _year,
        if (grad != null) 'graduationYear': grad,
        'technicalSkills': Valid.splitList(_skills.text),
        'softSkills': const <String>[],
        'interests': Valid.splitList(_interests.text),
      };
    }
    return payload;
  }

  Future<void> _submit() async {
    final s = S.of(context);
    final token = ref.read(loginFlowProvider).registrationToken;
    if (token == null) {
      context.go('/login');
      return;
    }
    final errors = _validate(s);
    setState(() {
      _errors = errors;
      _formError = errors.isEmpty ? null : s.errFixFields;
    });
    if (errors.isNotEmpty) return;

    FocusScope.of(context).unfocus();
    setState(() => _busy = true);
    try {
      await ref.read(authControllerProvider.notifier).register(_payload(token));
      if (mounted) ref.read(loginFlowProvider.notifier).reset();
      // The router takes the new user to the home screen.
    } on ApiException catch (e) {
      if (!mounted) return;
      if (e.code == 'ACCOUNT_EXISTS') {
        ref.read(loginFlowProvider.notifier).reset();
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(s.errorText(e))));
        context.go('/login');
        return;
      }
      if (e.code == 'REGISTRATION_EXPIRED') {
        // The 20-minute proof of the number has lapsed; this form cannot be
        // sent again. Back to sign-in with the number still filled in.
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(s.errorText(e))));
        context.go('/login');
        return;
      }
      setState(() {
        // A list item error arrives as `student.technicalSkills.0`; show it on the list's field.
        _errors = <String, String>{
          for (final f in e.fields.entries) f.key.replaceFirst(RegExp(r'\.\d+$'), ''): s.serverFieldError(f.value),
        };
        _formError = s.errorText(e);
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _formError = s.errorText(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _pickLocality() async {
    final picked = await showLocalityPicker(context, selectedId: _locality?.id);
    if (picked == null || !mounted) return;
    setState(() {
      _locality = picked;
      _errors = Map<String, String>.of(_errors)..remove('citizen.localityId');
    });
  }

  Future<void> _pickDob() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: _dob ?? DateTime(now.year - 25, 1, 1),
      firstDate: DateTime(1920, 1, 1),
      lastDate: now,
      initialEntryMode: DatePickerEntryMode.calendarOnly,
    );
    if (picked == null || !mounted) return;
    setState(() => _dob = picked);
  }

  void _cancel() {
    ref.read(loginFlowProvider.notifier).reset();
    context.go('/login');
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final flow = ref.watch(loginFlowProvider);
    final formError = _formError;
    final dob = _dob;

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, result) {
        if (!didPop) _cancel();
      },
      child: Scaffold(
        appBar: buildAppBar(
          context,
          title: s.createAccount,
          bordered: true,
          automaticallyImplyLeading: false,
          actions: [
            TextButton(
              onPressed: _busy ? null : _cancel,
              style: TextButton.styleFrom(foregroundColor: AppColors.text2),
              child: Text(s.cancel),
            ),
            const SizedBox(width: Space.sm),
          ],
        ),
        body: SafeArea(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(Space.page, Space.xl, Space.page, Space.x5),
            children: [
              Text(s.registerIntro(flow.phoneDisplay), style: theme.bodyMedium?.copyWith(color: AppColors.text2)),
              const SizedBox(height: Space.xxl),
              LabeledField(
                label: s.fullName,
                child: TextField(
                  controller: _name,
                  textCapitalization: TextCapitalization.words,
                  textInputAction: TextInputAction.next,
                  autofillHints: const [AutofillHints.name],
                  decoration: fieldDecoration(context, hint: s.fullNameHint, error: _errors['name']),
                ),
              ),
              const SizedBox(height: Space.xl),
              FieldLabel(s.iAmA),
              Segmented<_Role>(
                segments: [(_Role.citizen, s.roleCitizen), (_Role.student, s.roleStudent)],
                value: _role,
                onChanged: (role) => setState(() => _role = role),
              ),
              const SizedBox(height: Space.sm),
              Text(
                _isStudent ? s.roleStudentHint : s.roleCitizenHint,
                style: theme.bodySmall?.copyWith(color: AppColors.text3),
              ),
              const SizedBox(height: Space.x3),
              _SectionTitle(title: s.whereYouLive, optional: _isStudent),
              if (_isStudent)
                Padding(
                  padding: const EdgeInsets.only(bottom: Space.lg),
                  child: Text(s.studentAddressHint, style: theme.bodySmall?.copyWith(color: AppColors.text3)),
                ),
              FieldLabel(s.villageOrWard),
              PickerField(
                value: _locality?.name,
                placeholder: s.chooseLocality,
                icon: Icons.place_outlined,
                error: _errors['citizen.localityId'],
                onTap: _pickLocality,
              ),
              const SizedBox(height: Space.xl),
              LabeledField(
                label: s.address,
                child: TextField(
                  controller: _address,
                  minLines: 2,
                  maxLines: 4,
                  maxLength: 300,
                  textCapitalization: TextCapitalization.sentences,
                  decoration: fieldDecoration(
                    context,
                    hint: s.addressHint,
                    error: _errors['citizen.address'],
                    counterText: '',
                  ),
                ),
              ),
              const SizedBox(height: Space.xl),
              LabeledField(
                label: s.pincode,
                optional: true,
                child: TextField(
                  controller: _pincode,
                  keyboardType: TextInputType.number,
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(6)],
                  decoration: fieldDecoration(context, hint: '411001', error: _errors['citizen.pincode']),
                ),
              ),
              const SizedBox(height: Space.xl),
              FieldLabel(s.gender, optional: true),
              Wrap(
                spacing: Space.sm,
                runSpacing: Space.sm,
                children: [
                  for (final g in const ['FEMALE', 'MALE', 'OTHER', 'UNDISCLOSED'])
                    FilterPill(
                      label: s.genderLabel(g),
                      selected: _gender == g,
                      onTap: () => setState(() => _gender = _gender == g ? null : g),
                    ),
                ],
              ),
              const SizedBox(height: Space.xl),
              FieldLabel(s.dateOfBirth, optional: true),
              PickerField(
                value: dob == null ? null : fmtCalendarDate(DateTime.utc(dob.year, dob.month, dob.day), lang),
                placeholder: s.chooseDate,
                icon: Icons.calendar_today_outlined,
                error: _errors['citizen.dateOfBirth'],
                onTap: _pickDob,
              ),
              if (_isStudent) ...[
                const SizedBox(height: Space.x3),
                _SectionTitle(title: s.studyDetails),
                LabeledField(
                  label: s.email,
                  child: TextField(
                    controller: _email,
                    keyboardType: TextInputType.emailAddress,
                    autofillHints: const [AutofillHints.email],
                    decoration: fieldDecoration(context, hint: 'name@college.edu.in', error: _errors['student.email']),
                  ),
                ),
                const SizedBox(height: Space.xl),
                LabeledField(
                  label: s.institution,
                  child: TextField(
                    controller: _institution,
                    textCapitalization: TextCapitalization.words,
                    decoration: fieldDecoration(context, hint: s.institutionHint, error: _errors['student.institution']),
                  ),
                ),
                const SizedBox(height: Space.xl),
                LabeledField(
                  label: s.course,
                  child: TextField(
                    controller: _course,
                    textCapitalization: TextCapitalization.words,
                    decoration: fieldDecoration(context, hint: s.courseHint, error: _errors['student.course']),
                  ),
                ),
                const SizedBox(height: Space.xl),
                LabeledField(
                  label: s.qualification,
                  child: TextField(
                    controller: _qualification,
                    textCapitalization: TextCapitalization.words,
                    decoration: fieldDecoration(
                      context,
                      hint: s.qualificationHint,
                      error: _errors['student.qualification'],
                    ),
                  ),
                ),
                const SizedBox(height: Space.xl),
                FieldLabel(s.yearOfStudy),
                Wrap(
                  spacing: Space.sm,
                  runSpacing: Space.sm,
                  children: [
                    for (var y = 1; y <= 6; y++)
                      FilterPill(label: s.yearN(y), selected: _year == y, onTap: () => setState(() => _year = y)),
                  ],
                ),
                const SizedBox(height: Space.xl),
                LabeledField(
                  label: s.graduationYear,
                  optional: true,
                  child: TextField(
                    controller: _gradYear,
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(4)],
                    decoration: fieldDecoration(context, hint: '2027', error: _errors['student.graduationYear']),
                  ),
                ),
                const SizedBox(height: Space.xl),
                LabeledField(
                  label: s.technicalSkills,
                  optional: true,
                  helper: s.commaSeparated,
                  child: TextField(
                    controller: _skills,
                    decoration: fieldDecoration(context, hint: s.skillsHint, error: _errors['student.technicalSkills']),
                  ),
                ),
                const SizedBox(height: Space.xl),
                LabeledField(
                  label: s.interests,
                  optional: true,
                  helper: s.commaSeparated,
                  child: TextField(
                    controller: _interests,
                    decoration: fieldDecoration(context, hint: s.interestsHint, error: _errors['student.interests']),
                  ),
                ),
              ],
              const SizedBox(height: Space.x3),
              _ConsentBox(
                value: _consent,
                error: _errors['consent'],
                onChanged: (v) => setState(() {
                  _consent = v;
                  if (v) _errors = Map<String, String>.of(_errors)..remove('consent');
                }),
              ),
              if (formError != null) InlineError(formError),
              const SizedBox(height: Space.xl),
              BusyButton(label: s.createAccount, busy: _busy, onPressed: _submit),
            ],
          ),
        ),
      ),
    );
  }
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle({required this.title, this.optional = false});

  final String title;
  final bool optional;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: Space.lg),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Hairline(),
          const SizedBox(height: Space.xl),
          Text.rich(
            TextSpan(
              text: title,
              style: theme.titleMedium,
              children: [
                if (optional)
                  TextSpan(text: '  ${s.optional}', style: theme.bodySmall?.copyWith(color: AppColors.text3)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// The DPDP notice: what is collected, why, and the user's rights, in plain
/// words, with the consent checkbox under it.
class _ConsentBox extends StatelessWidget {
  const _ConsentBox({required this.value, required this.onChanged, this.error});

  final bool value;
  final ValueChanged<bool> onChanged;
  final String? error;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final err = error;
    return Panel(
      padding: EdgeInsets.zero,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(Space.lg, Space.lg, Space.lg, Space.md),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(Icons.shield_outlined, size: 18, color: AppColors.text2),
                    const SizedBox(width: Space.sm),
                    Expanded(child: Text(s.privacyTitle, style: theme.titleSmall)),
                  ],
                ),
                const SizedBox(height: Space.sm),
                Text(s.privacyBody, style: theme.bodySmall?.copyWith(color: AppColors.text2, height: 1.5)),
              ],
            ),
          ),
          const Hairline(),
          InkWell(
            onTap: () => onChanged(!value),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: Space.xs, vertical: Space.xs),
              child: Row(
                children: [
                  Checkbox(value: value, onChanged: (v) => onChanged(v ?? false)),
                  Expanded(child: Text(s.privacyAgree, style: theme.bodyMedium)),
                  const SizedBox(width: Space.md),
                ],
              ),
            ),
          ),
          if (err != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(Space.lg, 0, Space.lg, Space.md),
              child: Text(err, style: theme.bodySmall?.copyWith(color: AppColors.danger)),
            ),
        ],
      ),
    );
  }
}
