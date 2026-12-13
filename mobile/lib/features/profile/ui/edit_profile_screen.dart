import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/auth/account_api.dart';
import '../../../core/auth/auth_controller.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/validators.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/buttons.dart';
import '../../../core/widgets/dialogs.dart';
import '../../../core/widgets/form_fields.dart';
import '../../../core/widgets/pills.dart';
import '../../../core/widgets/states.dart';
import '../../public/ui/locality_picker.dart';

/// Name, address and the other citizen details.
class EditProfileScreen extends ConsumerStatefulWidget {
  const EditProfileScreen({super.key});

  @override
  ConsumerState<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends ConsumerState<EditProfileScreen> {
  final _name = TextEditingController();
  final _address = TextEditingController();
  final _pincode = TextEditingController();
  final _altPhone = TextEditingController();
  String? _localityId;
  String? _localityName;
  String? _gender;
  DateTime? _dob;
  bool _busy = false;
  Map<String, String> _errors = const <String, String>{};
  String? _formError;

  @override
  void initState() {
    super.initState();
    final user = ref.read(currentUserProvider);
    if (user == null) return;
    _name.text = user.name;
    final c = user.citizenProfile;
    if (c != null) {
      _address.text = c.address;
      _pincode.text = c.pincode ?? '';
      _altPhone.text = c.alternatePhone ?? '';
      _localityId = c.locality.id.isEmpty ? null : c.locality.id;
      _localityName = c.locality.name;
      _gender = c.gender;
      final dob = c.dateOfBirth;
      // A calendar date stored as midnight UTC.
      _dob = dob == null ? null : DateTime(dob.toUtc().year, dob.toUtc().month, dob.toUtc().day);
    }
  }

  @override
  void dispose() {
    _name.dispose();
    _address.dispose();
    _pincode.dispose();
    _altPhone.dispose();
    super.dispose();
  }

  bool get _hasCitizenInput => _localityId != null || _address.text.trim().isNotEmpty;

  Future<void> _pickLocality() async {
    final picked = await showLocalityPicker(context, selectedId: _localityId);
    if (picked == null || !mounted) return;
    setState(() {
      _localityId = picked.id;
      _localityName = picked.name;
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

  Future<void> _save() async {
    final s = S.of(context);
    final e = <String, String>{};
    if (!Valid.length(_name.text, 2, 120)) e['name'] = s.errNameLength;
    final pin = _pincode.text.trim();
    final alt = _altPhone.text.trim();
    if (_hasCitizenInput) {
      if (_localityId == null) e['citizen.localityId'] = s.errLocalityRequired;
      if (!Valid.length(_address.text, 5, 300)) e['citizen.address'] = s.errAddressLength;
      if (pin.isNotEmpty && !Valid.pincode(pin)) e['citizen.pincode'] = s.errPincode;
      if (alt.isNotEmpty && Valid.indianMobile(alt) == null) e['citizen.alternatePhone'] = s.errPhoneInvalid;
    }
    setState(() {
      _errors = e;
      _formError = e.isEmpty ? null : s.errFixFields;
    });
    if (e.isNotEmpty) return;

    final dob = _dob;
    final patch = <String, dynamic>{'name': _name.text.trim()};
    final localityId = _localityId;
    if (_hasCitizenInput && localityId != null) {
      patch['citizen'] = <String, dynamic>{
        'localityId': localityId,
        'address': _address.text.trim(),
        'pincode': pin.isEmpty ? null : pin,
        'gender': _gender,
        'dateOfBirth': dob == null ? null : isoDay(dob),
        'alternatePhone': alt.isEmpty ? null : Valid.indianMobile(alt),
      };
    }

    FocusScope.of(context).unfocus();
    setState(() => _busy = true);
    try {
      final updated = await ref.read(meApiProvider).update(patch);
      if (!mounted) return;
      ref.read(authControllerProvider.notifier).setUser(updated);
      showSnack(context, s.detailsSaved);
      context.pop();
    } on ApiException catch (err) {
      if (!mounted) return;
      setState(() {
        _errors = err.fields.map((key, value) => MapEntry(key, s.serverFieldError(value)));
        _formError = s.errorText(err);
      });
    } catch (err) {
      if (!mounted) return;
      setState(() => _formError = s.errorText(err));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final lang = ref.watch(localeControllerProvider);
    final dob = _dob;
    final formError = _formError;
    return Scaffold(
      appBar: buildAppBar(context, title: s.editDetails, bordered: true),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(Space.page, Space.xl, Space.page, Space.x5),
          children: [
            LabeledField(
              label: s.fullName,
              child: TextField(
                controller: _name,
                textCapitalization: TextCapitalization.words,
                decoration: fieldDecoration(context, error: _errors['name']),
              ),
            ),
            const SizedBox(height: Space.xl),
            FieldLabel(s.villageOrWard),
            PickerField(
              value: _localityName,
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
                decoration: fieldDecoration(context, hint: s.addressHint, error: _errors['citizen.address'], counterText: ''),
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
                decoration: fieldDecoration(context, error: _errors['citizen.pincode']),
              ),
            ),
            const SizedBox(height: Space.xl),
            LabeledField(
              label: s.alternatePhone,
              optional: true,
              child: TextField(
                controller: _altPhone,
                keyboardType: TextInputType.phone,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(10)],
                decoration: fieldDecoration(context, prefixText: '+91  ', error: _errors['citizen.alternatePhone']),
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
            const SizedBox(height: Space.x3),
            if (formError != null) InlineError(formError),
            const SizedBox(height: Space.sm),
            BusyButton(label: s.save, busy: _busy, onPressed: _save),
          ],
        ),
      ),
    );
  }
}
