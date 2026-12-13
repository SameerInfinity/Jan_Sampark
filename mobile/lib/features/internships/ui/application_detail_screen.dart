import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/api/file_view.dart';
import '../../../core/api/providers.dart';
import '../../../core/l10n/app_lang.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/launch.dart';
import '../../../core/utils/revision.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/buttons.dart';
import '../../../core/widgets/dialogs.dart';
import '../../../core/widgets/docket.dart';
import '../../../core/widgets/form_fields.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/section.dart';
import '../../../core/widgets/states.dart';
import '../../../core/widgets/status_label.dart';
import '../data/internships_api.dart';
import 'certificates_screen.dart';

class ApplicationDetailScreen extends ConsumerWidget {
  const ApplicationDetailScreen({super.key, required this.id});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    return Scaffold(
      appBar: buildAppBar(context, title: s.application, bordered: true),
      body: AsyncBody<ApplicationDetail>(
        value: ref.watch(applicationDetailProvider(id)),
        onRetry: () => ref.invalidate(applicationDetailProvider(id)),
        builder: (a) => RefreshIndicator(
          onRefresh: () {
            ref.invalidate(applicationDetailProvider(id));
            return ref.read(applicationDetailProvider(id).future);
          },
          child: _Body(application: a),
        ),
      ),
    );
  }
}

class _Body extends ConsumerStatefulWidget {
  const _Body({required this.application});

  final ApplicationDetail application;

  @override
  ConsumerState<_Body> createState() => _BodyState();
}

class _BodyState extends ConsumerState<_Body> {
  bool _busy = false;

  Future<void> _run(Future<void> Function() action, String done) async {
    final s = S.of(context);
    setState(() => _busy = true);
    try {
      await action();
      if (!mounted) return;
      showSnack(context, done);
      ref.read(applicationsRevision.notifier).bump();
    } catch (e) {
      if (!mounted) return;
      showSnack(context, s.errorText(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _withdraw() async {
    final s = S.of(context);
    final ok = await confirmAction(
      context,
      title: s.withdrawTitle,
      message: s.withdrawBody,
      confirmLabel: s.withdraw,
      destructive: true,
    );
    if (!ok || !mounted) return;
    final api = ref.read(internshipsApiProvider);
    await _run(() => api.withdraw(widget.application.id), s.applicationWithdrawn);
  }

  Future<void> _accept() async {
    final s = S.of(context);
    final ok = await confirmAction(
      context,
      title: s.acceptOfferTitle,
      message: s.acceptOfferBody,
      confirmLabel: s.acceptOffer,
    );
    if (!ok || !mounted) return;
    final api = ref.read(internshipsApiProvider);
    await _run(() => api.respondToOffer(widget.application.id, accept: true), s.offerAccepted);
  }

  Future<void> _decline() async {
    final s = S.of(context);
    final note = await showDialog<String>(context: context, builder: (context) => const _DeclineDialog());
    if (note == null || !mounted) return;
    final api = ref.read(internshipsApiProvider);
    await _run(() => api.respondToOffer(widget.application.id, accept: false, note: note), s.offerDeclined);
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final a = widget.application;
    final placement = a.placement;
    final certificate = a.certificate;
    final cover = a.coverLetter;
    final resume = a.resume;

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(Space.page, Space.xl, Space.page, Space.x5),
      children: [
        ReceiptStub(
          label: s.applicationNumber,
          number: a.referenceNo,
          copyHint: s.copied,
          status: StatusLabel(tone: applicationTone(a.status), label: s.applicationStatus(a.status), strong: true),
          rows: [
            (s.internship, a.internship.title),
            (s.department, a.internship.department),
            (s.appliedOnLabel, fmtDate(a.createdAt, lang)),
          ],
        ),
        const SizedBox(height: Space.xl),
        _Steps(status: a.status),
        const SizedBox(height: Space.sm),
        Text(s.applicationStatusHelp(a.status), style: theme.bodySmall?.copyWith(color: AppColors.text2)),
        if (placement != null) ...[
          const SizedBox(height: Space.xl),
          _PlacementPanel(
            placement: placement,
            canRespond: a.canRespondToOffer,
            busy: _busy,
            onAccept: _accept,
            onDecline: _decline,
          ),
        ],
        if (certificate != null && !certificate.revoked) ...[
          const SizedBox(height: Space.xl),
          CertificateCard(certificate: certificate, title: a.internship.title),
        ],
        if (cover != null && cover.isNotEmpty)
          TextBlock(title: s.coverNote, child: Text(cover, style: theme.bodyMedium?.copyWith(height: 1.55))),
        if (resume != null) ...[
          TextBlock(title: s.resume, child: _FileRow(file: resume)),
        ],
        TextBlock(
          title: s.history,
          child: Column(
            children: [
              for (final e in a.timeline.reversed) _EventRow(event: e, lang: lang),
            ],
          ),
        ),
        const SizedBox(height: Space.lg),
        TextButton(
          onPressed: () => context.push('/internships/${a.internship.id}'),
          child: Text(s.viewInternship),
        ),
        if (a.canWithdraw) ...[
          const SizedBox(height: Space.lg),
          SecondaryButton(label: s.withdraw, busy: _busy, onPressed: _withdraw),
        ],
      ],
    );
  }
}

class _Steps extends StatelessWidget {
  const _Steps({required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    final ended = status == 'REJECTED' || status == 'WITHDRAWN';
    final index = applicationSteps.indexOf(status);
    final color = applicationTone(status).color;
    return Row(
      children: [
        for (var i = 0; i < applicationSteps.length; i++) ...[
          if (i > 0) const SizedBox(width: Space.xs),
          Expanded(
            child: Container(
              height: 4,
              decoration: BoxDecoration(
                color: !ended && i <= index ? color : AppColors.outline,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

class _PlacementPanel extends ConsumerWidget {
  const _PlacementPanel({
    required this.placement,
    required this.canRespond,
    required this.busy,
    required this.onAccept,
    required this.onDecline,
  });

  final Placement placement;
  final bool canRespond;
  final bool busy;
  final VoidCallback onAccept;
  final VoidCallback onDecline;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final p = placement;
    final joining = p.joiningDate;
    final end = p.endDate;
    final mentor = p.mentorName;
    final location = p.reportingLocation;
    final note = p.offerNote;
    return Panel(
      borderColor: canRespond ? AppColors.accent : AppColors.outline,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(child: Text(canRespond ? s.placementOffer : s.placement, style: theme.titleSmall)),
              StatusLabel(tone: placementTone(p.status), label: s.placementStatus(p.status)),
            ],
          ),
          const SizedBox(height: Space.sm),
          if (joining != null) InfoRow(label: s.joiningDate, value: fmtLongDay(joining, lang), icon: Icons.event_outlined),
          if (end != null) InfoRow(label: s.endDate, value: fmtDate(end, lang), icon: Icons.event_available_outlined),
          if (location != null && location.isNotEmpty)
            InfoRow(label: s.reportAt, value: location, icon: Icons.place_outlined),
          if (mentor != null && mentor.isNotEmpty) InfoRow(label: s.mentor, value: mentor, icon: Icons.person_outline),
          if (note != null && note.isNotEmpty) ...[
            const SizedBox(height: Space.sm),
            Text(note, style: theme.bodyMedium?.copyWith(color: AppColors.text2)),
          ],
          if (canRespond) ...[
            const SizedBox(height: Space.lg),
            BusyButton(label: s.acceptOffer, busy: busy, onPressed: onAccept),
            const SizedBox(height: Space.sm),
            SecondaryButton(label: s.declineOffer, onPressed: busy ? null : onDecline),
          ],
        ],
      ),
    );
  }
}

class _DeclineDialog extends StatefulWidget {
  const _DeclineDialog();

  @override
  State<_DeclineDialog> createState() => _DeclineDialogState();
}

class _DeclineDialogState extends State<_DeclineDialog> {
  final _note = TextEditingController();

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    return AlertDialog(
      backgroundColor: AppColors.surface,
      surfaceTintColor: AppColors.surface,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.sheet)),
      title: Text(s.declineOfferTitle, style: theme.titleMedium),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(s.declineOfferBody, style: theme.bodyMedium?.copyWith(color: AppColors.text2)),
          const SizedBox(height: Space.md),
          TextField(
            controller: _note,
            minLines: 2,
            maxLines: 4,
            maxLength: 500,
            decoration: fieldDecoration(context, hint: s.declineReasonHint, counterText: ''),
          ),
        ],
      ),
      actionsPadding: const EdgeInsets.fromLTRB(Space.lg, 0, Space.lg, Space.lg),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          style: TextButton.styleFrom(foregroundColor: AppColors.text2),
          child: Text(s.cancel),
        ),
        FilledButton(
          onPressed: () => Navigator.of(context).pop(_note.text.trim()),
          style: FilledButton.styleFrom(backgroundColor: AppColors.danger),
          child: Text(s.declineOffer),
        ),
      ],
    );
  }
}

class _FileRow extends ConsumerWidget {
  const _FileRow({required this.file});

  final FileView file;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    return Panel(
      radius: Radii.control,
      padding: const EdgeInsets.symmetric(horizontal: Space.lg, vertical: Space.md),
      onTap: () async {
        final ok = await openStoredFile(ref.read(apiClientProvider), file);
        if (!ok && context.mounted) showSnack(context, s.couldNotOpenFile);
      },
      child: Row(
        children: [
          const Icon(Icons.picture_as_pdf_outlined, size: 20, color: AppColors.text2),
          const SizedBox(width: Space.md),
          Expanded(
            child: Text(
              '${file.originalName} · ${fmtBytes(file.sizeBytes)}',
              style: theme.bodyMedium,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
          const Icon(Icons.open_in_new, size: 18, color: AppColors.text3),
        ],
      ),
    );
  }
}

/// The server writes its own events in English; show them in the app's
/// language and keep office messages as written.
(String, String?) applicationEventText(S s, AppLang lang, String? toStatus, String? message) {
  final title = toStatus != null ? s.applicationStatus(toStatus) : s.update;
  if (message == null || message.isEmpty) return (title, null);
  if (lang == AppLang.en) return (title, message);
  if (message == 'Application submitted') return (title, s.appEvSubmitted);
  if (message == 'Application resubmitted') return (title, s.appEvResubmitted);
  if (message == 'Withdrawn by the student') return (title, s.appEvWithdrawn);
  if (message == 'Placement confirmed by the student') return (s.placement, s.appEvPlacementConfirmed);
  if (message.startsWith('Placement offer declined by the student')) return (s.placement, s.appEvPlacementDeclined);
  if (message.startsWith('Placement offered')) return (s.placementOffer, s.appEvPlacementOffered);
  if (message == 'Internship started') return (s.placement, s.appEvStarted);
  if (message == 'Internship completed') return (s.placement, s.appEvCompleted);
  if (message.startsWith('Certificate ') && message.endsWith(' issued')) return (s.certificate, s.appEvCertificate);
  return (title, message);
}

class _EventRow extends StatelessWidget {
  const _EventRow({required this.event, required this.lang});

  final ApplicationEvent event;
  final AppLang lang;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final text = applicationEventText(s, lang, event.toStatus, event.message);
    final to = event.toStatus;
    final body = text.$2;
    return Padding(
      padding: const EdgeInsets.only(bottom: Space.lg),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.only(top: 5),
            child: StatusDot(tone: to != null ? applicationTone(to) : Tone.submitted),
          ),
          const SizedBox(width: Space.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(text.$1, style: theme.titleSmall),
                Text(fmtDateTime(event.createdAt, lang), style: theme.bodySmall?.copyWith(fontFeatures: tabular)),
                if (body != null) ...[
                  const SizedBox(height: Space.xs),
                  Text(body, style: theme.bodyMedium?.copyWith(color: AppColors.text2)),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
