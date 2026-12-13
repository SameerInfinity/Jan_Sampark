import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/file_view.dart';
import '../../../core/api/providers.dart';
import '../../../core/auth/account_api.dart';
import '../../../core/auth/app_user.dart';
import '../../../core/auth/auth_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/launch.dart';
import '../../../core/utils/validators.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/buttons.dart';
import '../../../core/widgets/dialogs.dart';
import '../../../core/widgets/form_fields.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/pills.dart';
import '../../../core/widgets/states.dart';
import '../../internships/ui/apply_screen.dart' show pickAndUploadResume;

/// Academic details and the resume used for internship applications.
/// Saving it for the first time turns a citizen account into a student one.
class StudentProfileScreen extends ConsumerStatefulWidget {
  const StudentProfileScreen({super.key});

  @override
  ConsumerState<StudentProfileScreen> createState() => _StudentProfileScreenState();
}

class _StudentProfileScreenState extends ConsumerState<StudentProfileScreen> {
  final _email = TextEditingController();
  final _institution = TextEditingController();
  final _course = TextEditingController();
  final _qualification = TextEditingController();
  final _gradYear = TextEditingController();
  final _technical = TextEditingController();
  final _soft = TextEditingController();
  final _interests = TextEditingController();
  final _bio = TextEditingController();
  final _linkedin = TextEditingController();
  final _portfolio = TextEditingController();
  int _year = 1;
  bool _busy = false;
  double? _uploadProgress;
  Map<String, String> _errors = const <String, String>{};
  String? _formError;

  @override
  void initState() {
    super.initState();
    final user = ref.read(currentUserProvider);
    final p = user?.studentProfile;
    if (user != null && p == null) _email.text = user.email ?? '';
    if (p == null) return;
    _email.text = p.email;
    _institution.text = p.institution;
    _course.text = p.course;
    _qualification.text = p.qualification;
    _gradYear.text = p.graduationYear?.toString() ?? '';
    _technical.text = p.technicalSkills.join(', ');
    _soft.text = p.softSkills.join(', ');
    _interests.text = p.interests.join(', ');
    _bio.text = p.bio ?? '';
    _linkedin.text = p.linkedinUrl ?? '';
    _portfolio.text = p.portfolioUrl ?? '';
    _year = p.yearOfStudy.clamp(1, 6).toInt();
  }

  @override
  void dispose() {
    for (final c in [
      _email,
      _institution,
      _course,
      _qualification,
      _gradYear,
      _technical,
      _soft,
      _interests,
      _bio,
      _linkedin,
      _portfolio,
    ]) {
      c.dispose();
    }
    super.dispose();
  }

  Map<String, String> _validate(S s) {
    final e = <String, String>{};
    if (!Valid.email(_email.text)) e['email'] = s.errEmail;
    if (!Valid.length(_institution.text, 2, 200)) e['institution'] = s.errRequired;
    if (!Valid.length(_course.text, 2, 120)) e['course'] = s.errRequired;
    if (!Valid.length(_qualification.text, 2, 80)) e['qualification'] = s.errRequired;
    final grad = _gradYear.text.trim();
    if (grad.isNotEmpty) {
      final y = int.tryParse(grad);
      if (y == null || y < 2000 || y > 2040) e['graduationYear'] = s.errGradYear;
    }
    final linkedin = _linkedin.text.trim();
    if (linkedin.isNotEmpty && !Valid.url(linkedin)) e['linkedinUrl'] = s.errUrl;
    final portfolio = _portfolio.text.trim();
    if (portfolio.isNotEmpty && !Valid.url(portfolio)) e['portfolioUrl'] = s.errUrl;
    if (_bio.text.trim().length > 1000) e['bio'] = s.errTooLong;
    return e;
  }

  Future<void> _save() async {
    final s = S.of(context);
    final errors = _validate(s);
    setState(() {
      _errors = errors;
      _formError = errors.isEmpty ? null : s.errFixFields;
    });
    if (errors.isNotEmpty) return;

    String? orNull(TextEditingController c) {
      final v = c.text.trim();
      return v.isEmpty ? null : v;
    }

    final body = <String, dynamic>{
      'email': _email.text.trim(),
      'institution': _institution.text.trim(),
      'course': _course.text.trim(),
      'qualification': _qualification.text.trim(),
      'yearOfStudy': _year,
      'graduationYear': int.tryParse(_gradYear.text.trim()),
      'technicalSkills': Valid.splitList(_technical.text),
      'softSkills': Valid.splitList(_soft.text),
      'interests': Valid.splitList(_interests.text),
      'bio': orNull(_bio),
      'linkedinUrl': orNull(_linkedin),
      'portfolioUrl': orNull(_portfolio),
    };

    FocusScope.of(context).unfocus();
    setState(() => _busy = true);
    try {
      final updated = await ref.read(meApiProvider).saveStudentProfile(body);
      if (!mounted) return;
      ref.read(authControllerProvider.notifier).setUser(updated);
      showSnack(context, s.detailsSaved);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        // A list item error arrives as `technicalSkills.0`; show it on the list's field.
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

  Future<void> _uploadResume() async {
    final s = S.of(context);
    setState(() => _uploadProgress = 0);
    try {
      final file = await pickAndUploadResume(
        context,
        ref.read(apiClientProvider),
        onProgress: (f) {
          if (mounted) setState(() => _uploadProgress = f);
        },
      );
      if (file == null || !mounted) return;
      final updated = await ref.read(meApiProvider).setResume(file.id);
      if (!mounted) return;
      ref.read(authControllerProvider.notifier).setUser(updated);
      showSnack(context, s.resumeSaved);
    } catch (e) {
      if (mounted) showSnack(context, s.errorText(e));
    } finally {
      if (mounted) setState(() => _uploadProgress = null);
    }
  }

  Future<void> _removeResume() async {
    final s = S.of(context);
    final ok = await confirmAction(
      context,
      title: s.removeResumeTitle,
      message: s.removeResumeBody,
      confirmLabel: s.remove,
      destructive: true,
    );
    if (!ok || !mounted) return;
    try {
      final updated = await ref.read(meApiProvider).setResume(null);
      if (!mounted) return;
      ref.read(authControllerProvider.notifier).setUser(updated);
    } catch (e) {
      if (mounted) showSnack(context, s.errorText(e));
    }
  }

  Widget _field(String label, TextEditingController c, String key,
      {bool optional = false, String? hint, String? helper, TextInputType? keyboard, int maxLines = 1}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Space.xl),
      child: LabeledField(
        label: label,
        optional: optional,
        helper: helper,
        child: TextField(
          controller: c,
          keyboardType: keyboard,
          minLines: 1,
          maxLines: maxLines,
          textCapitalization: keyboard == null ? TextCapitalization.sentences : TextCapitalization.none,
          decoration: fieldDecoration(context, hint: hint, error: _errors[key]),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final user = ref.watch(currentUserProvider);
    final profile = user?.studentProfile;
    final resume = profile?.resume;
    final formError = _formError;
    final progress = _uploadProgress;

    return Scaffold(
      appBar: buildAppBar(context, title: s.studentProfile, bordered: true),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(Space.page, Space.xl, Space.page, Space.x5),
          children: [
            if (profile == null) ...[
              NoteBox(icon: Icons.school_outlined, child: Text(s.becomeStudentNote)),
              const SizedBox(height: Space.xl),
            ],
            _field(s.email, _email, 'email', hint: 'name@college.edu.in', keyboard: TextInputType.emailAddress),
            _field(s.institution, _institution, 'institution', hint: s.institutionHint),
            _field(s.course, _course, 'course', hint: s.courseHint),
            _field(s.qualification, _qualification, 'qualification', hint: s.qualificationHint),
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
            Padding(
              padding: const EdgeInsets.only(bottom: Space.xl),
              child: LabeledField(
                label: s.graduationYear,
                optional: true,
                child: TextField(
                  controller: _gradYear,
                  keyboardType: TextInputType.number,
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(4)],
                  decoration: fieldDecoration(context, hint: '2027', error: _errors['graduationYear']),
                ),
              ),
            ),
            _field(s.technicalSkills, _technical, 'technicalSkills', optional: true, hint: s.skillsHint, helper: s.commaSeparated),
            _field(s.softSkills, _soft, 'softSkills', optional: true, hint: s.softSkillsHint, helper: s.commaSeparated),
            _field(s.interests, _interests, 'interests', optional: true, hint: s.interestsHint, helper: s.commaSeparated),
            _field(s.aboutYou, _bio, 'bio', optional: true, hint: s.aboutYouHint, maxLines: 6),
            _field(s.linkedin, _linkedin, 'linkedinUrl', optional: true, hint: 'https://linkedin.com/in/…', keyboard: TextInputType.url),
            _field(s.portfolio, _portfolio, 'portfolioUrl', optional: true, hint: 'https://', keyboard: TextInputType.url),
            if (formError != null) InlineError(formError),
            const SizedBox(height: Space.sm),
            BusyButton(label: profile == null ? s.saveAndBecomeStudent : s.save, busy: _busy, onPressed: _save),
            const SizedBox(height: Space.x3),
            Text(s.resume, style: theme.titleMedium),
            const SizedBox(height: Space.xs),
            Text(s.resumeHint, style: theme.bodySmall),
            const SizedBox(height: Space.md),
            if (profile == null)
              NoteBox(child: Text(s.saveDetailsFirst))
            else ...[
              if (resume != null) _ResumeTile(resume: resume, onRemove: _removeResume),
              const SizedBox(height: Space.sm),
              if (progress != null)
                LinearProgressIndicator(value: progress > 0 ? progress : null, minHeight: 3)
              else
                SecondaryButton(
                  label: resume == null ? s.uploadPdf : s.replaceResume,
                  icon: Icons.upload_file_outlined,
                  onPressed: _uploadResume,
                ),
              const SizedBox(height: Space.xs),
              Text(s.pdfOnly, style: theme.bodySmall),
            ],
          ],
        ),
      ),
    );
  }
}

class _ResumeTile extends ConsumerWidget {
  const _ResumeTile({required this.resume, required this.onRemove});

  final ResumeRef resume;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    return Panel(
      radius: Radii.control,
      padding: const EdgeInsets.fromLTRB(Space.lg, Space.xs, Space.xs, Space.xs),
      child: Row(
        children: [
          const Icon(Icons.picture_as_pdf_outlined, size: 20, color: AppColors.text2),
          const SizedBox(width: Space.md),
          Expanded(
            child: Text(
              '${resume.originalName} · ${fmtBytes(resume.sizeBytes)}',
              style: theme.bodyMedium,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
          IconButton(
            tooltip: s.open,
            onPressed: () async {
              final file = FileView(
                id: resume.id,
                originalName: resume.originalName,
                mimeType: 'application/pdf',
                sizeBytes: resume.sizeBytes,
                url: '/api/v1/files/${resume.id}/content',
              );
              final ok = await openStoredFile(ref.read(apiClientProvider), file);
              if (!ok && context.mounted) showSnack(context, s.couldNotOpenFile);
            },
            icon: const Icon(Icons.open_in_new, size: 18, color: AppColors.text2),
          ),
          IconButton(
            tooltip: s.remove,
            onPressed: onRemove,
            icon: const Icon(Icons.delete_outline, size: 18, color: AppColors.text2),
          ),
        ],
      ),
    );
  }
}
