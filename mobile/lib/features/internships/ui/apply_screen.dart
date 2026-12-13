import 'package:file_picker/file_picker.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/api_exception.dart';
import '../../../core/api/providers.dart';
import '../../../core/auth/auth_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/revision.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/buttons.dart';
import '../../../core/widgets/dialogs.dart';
import '../../../core/widgets/form_fields.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/states.dart';
import '../data/internships_api.dart';

/// Picks a PDF and uploads it as a resume. Returns null when the user backs
/// out; throws [ApiException] when the upload fails.
Future<UploadedFile?> pickAndUploadResume(
  BuildContext context,
  ApiClient api, {
  required UploadProgress onProgress,
}) async {
  final s = S.of(context);
  FilePickerResult? result;
  try {
    result = await FilePicker.platform.pickFiles(type: FileType.custom, allowedExtensions: const ['pdf']);
  } catch (e) {
    if (context.mounted) showSnack(context, s.couldNotOpenFiles);
    return null;
  }
  if (result == null || result.files.isEmpty) return null;
  final file = result.files.first;
  final path = file.path;
  if (path == null) {
    if (context.mounted) showSnack(context, s.couldNotOpenFiles);
    return null;
  }
  if (file.size > 10 * 1024 * 1024) {
    throw ApiException(code: 'FILE_TOO_LARGE', message: 'Files must be smaller than 10 MB');
  }
  return api.upload(filePath: path, fileName: file.name, purpose: 'RESUME', onProgress: onProgress);
}

enum _ResumeChoice { profile, upload, none }

class ApplyScreen extends ConsumerStatefulWidget {
  const ApplyScreen({super.key, required this.internshipId});

  final String internshipId;

  @override
  ConsumerState<ApplyScreen> createState() => _ApplyScreenState();
}

class _ApplyScreenState extends ConsumerState<ApplyScreen> {
  final _cover = TextEditingController();
  _ResumeChoice? _choice;
  UploadedFile? _uploaded;
  String? _uploadedName;
  double? _progress;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _cover.dispose();
    super.dispose();
  }

  Future<void> _upload() async {
    final s = S.of(context);
    setState(() {
      _progress = 0;
      _error = null;
    });
    try {
      final uploaded = await pickAndUploadResume(
        context,
        ref.read(apiClientProvider),
        onProgress: (f) {
          if (mounted) setState(() => _progress = f);
        },
      );
      if (!mounted) return;
      setState(() {
        if (uploaded != null) {
          _uploaded = uploaded;
          _uploadedName = uploaded.originalName;
          _choice = _ResumeChoice.upload;
        }
        _progress = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _progress = null;
        _error = s.errorText(e);
      });
    }
  }

  Future<void> _submit(_ResumeChoice choice) async {
    final s = S.of(context);
    FocusScope.of(context).unfocus();
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final application = await ref.read(internshipsApiProvider).apply(
            widget.internshipId,
            coverLetter: _cover.text.trim(),
            resumeFileId: choice == _ResumeChoice.upload ? _uploaded?.id : null,
          );
      if (!mounted) return;
      ref.read(applicationsRevision.notifier).bump();
      showSnack(context, s.applicationSent);
      context.pushReplacement('/applications/${application.id}');
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _error = s.errorText(e));
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = s.errorText(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final internship = ref.watch(internshipDetailProvider(widget.internshipId)).valueOrNull;
    final profileResume = ref.watch(currentUserProvider)?.studentProfile?.resume;
    final choice = _choice ??
        (profileResume != null ? _ResumeChoice.profile : (_uploaded != null ? _ResumeChoice.upload : _ResumeChoice.none));
    final error = _error;
    final progress = _progress;

    return Scaffold(
      appBar: buildAppBar(context, title: s.apply, bordered: true),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(Space.page, Space.xl, Space.page, Space.x5),
          children: [
            if (internship != null) ...[
              Text(internship.title, style: theme.titleLarge),
              const SizedBox(height: Space.xs),
              Text(internship.department, style: theme.bodyMedium?.copyWith(color: AppColors.text2)),
              const SizedBox(height: Space.xxl),
            ],
            LabeledField(
              label: s.coverNote,
              optional: true,
              helper: s.coverNoteHelp,
              child: TextField(
                controller: _cover,
                minLines: 5,
                maxLines: 12,
                maxLength: 3000,
                textCapitalization: TextCapitalization.sentences,
                decoration: fieldDecoration(context, hint: s.coverNoteHint),
              ),
            ),
            const SizedBox(height: Space.xl),
            FieldLabel(s.resume),
            if (profileResume != null)
              _ResumeOption(
                selected: choice == _ResumeChoice.profile,
                title: s.useProfileResume,
                subtitle: '${profileResume.originalName} · ${fmtBytes(profileResume.sizeBytes)}',
                onTap: () => setState(() => _choice = _ResumeChoice.profile),
              ),
            if (_uploaded != null)
              _ResumeOption(
                selected: choice == _ResumeChoice.upload,
                title: s.uploadedResume,
                subtitle: _uploadedName ?? '',
                onTap: () => setState(() => _choice = _ResumeChoice.upload),
              ),
            if (profileResume == null && _uploaded == null)
              Padding(
                padding: const EdgeInsets.only(bottom: Space.sm),
                child: NoteBox(child: Text(s.noResumeYet)),
              ),
            if (progress != null)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: Space.sm),
                child: LinearProgressIndicator(value: progress > 0 ? progress : null, minHeight: 3),
              )
            else
              SecondaryButton(label: s.uploadPdf, icon: Icons.upload_file_outlined, onPressed: _busy ? null : _upload),
            const SizedBox(height: Space.xs),
            Text(s.pdfOnly, style: theme.bodySmall),
            if (error != null) InlineError(error),
            const SizedBox(height: Space.x3),
            BusyButton(
              label: s.sendApplication,
              busy: _busy,
              onPressed: progress != null ? null : () => _submit(choice),
            ),
          ],
        ),
      ),
    );
  }
}

class _ResumeOption extends StatelessWidget {
  const _ResumeOption({required this.selected, required this.title, required this.subtitle, required this.onTap});

  final bool selected;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: Space.sm),
      child: Panel(
        radius: Radii.control,
        color: selected ? AppColors.accentWash : AppColors.surface,
        borderColor: selected ? AppColors.accent : AppColors.outline,
        padding: const EdgeInsets.symmetric(horizontal: Space.lg, vertical: Space.md),
        onTap: onTap,
        child: Row(
          children: [
            const Icon(Icons.picture_as_pdf_outlined, size: 20, color: AppColors.text2),
            const SizedBox(width: Space.md),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: theme.titleSmall),
                  Text(subtitle, style: theme.bodySmall, maxLines: 1, overflow: TextOverflow.ellipsis),
                ],
              ),
            ),
            Icon(
              selected ? Icons.radio_button_checked : Icons.radio_button_unchecked,
              size: 20,
              color: selected ? AppColors.accent : AppColors.outlineStrong,
            ),
          ],
        ),
      ),
    );
  }
}
