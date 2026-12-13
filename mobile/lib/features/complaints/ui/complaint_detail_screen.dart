import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/providers.dart';
import '../../../core/config.dart';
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
import '../../../core/widgets/image_viewer.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/section.dart';
import '../../../core/widgets/states.dart';
import '../../../core/widgets/status_label.dart';
import '../data/complaints_api.dart';

class ComplaintDetailScreen extends ConsumerWidget {
  const ComplaintDetailScreen({super.key, required this.id});

  /// The complaint id or its docket number.
  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final value = ref.watch(complaintDetailProvider(id));
    return Scaffold(
      appBar: buildAppBar(context, title: s.complaint, bordered: true),
      body: AsyncBody<ComplaintDetail>(
        value: value,
        onRetry: () => ref.invalidate(complaintDetailProvider(id)),
        builder: (c) => RefreshIndicator(
          onRefresh: () {
            ref.invalidate(complaintDetailProvider(id));
            return ref.read(complaintDetailProvider(id).future);
          },
          child: _DetailBody(complaint: c, providerKey: id),
        ),
      ),
    );
  }
}

class _DetailBody extends ConsumerWidget {
  const _DetailBody({required this.complaint, required this.providerKey});

  final ComplaintDetail complaint;
  final String providerKey;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final c = complaint.summary;
    final due = c.dueAt;
    final resolvedAt = c.resolvedAt;
    final department = complaint.department;
    final note = complaint.resolutionNote;
    final address = complaint.address;
    final landmark = complaint.landmark;
    final rating = complaint.citizenRating;
    final open = complaintStepIndex(c.status) < complaintStepIndex('RESOLVED');

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(Space.page, Space.xl, Space.page, Space.x5),
      children: [
        ReceiptStub(
          label: s.docketNumber,
          number: c.trackingId,
          copyHint: s.copied,
          status: StatusLabel(tone: complaintTone(c.status), label: s.complaintStatus(c.status), strong: true),
          rows: [
            (s.category, c.category.name),
            (s.villageOrWard, c.locality.name),
            if (department != null) (s.department, department.name),
            (s.filedOn, fmtDateTime(c.createdAt, lang)),
            if (resolvedAt != null)
              (s.resolvedOn, fmtDate(resolvedAt, lang))
            else if (due != null && open)
              (s.targetDate, fmtDate(due, lang)),
          ],
        ),
        const SizedBox(height: Space.xl),
        _ProgressBar(status: c.status),
        if (c.isOverdue) ...[
          const SizedBox(height: Space.md),
          NoteBox(icon: Icons.schedule, child: Text(s.overdueNote)),
        ],
        if (note != null && note.isNotEmpty) ...[
          const SizedBox(height: Space.xl),
          Panel(
            color: AppColors.raised,
            borderColor: AppColors.raised,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(s.officeResolutionNote, style: theme.titleSmall),
                const SizedBox(height: Space.sm),
                Text(note, style: theme.bodyMedium),
              ],
            ),
          ),
        ],
        if (complaint.canGiveFeedback) ...[
          const SizedBox(height: Space.xl),
          _FeedbackForm(complaintId: complaint.id, providerKey: providerKey),
        ] else if (rating != null) ...[
          const SizedBox(height: Space.xl),
          _GivenFeedback(rating: rating, comment: complaint.citizenFeedback),
        ],
        const SizedBox(height: Space.x3),
        Text(c.title, style: theme.titleLarge),
        const SizedBox(height: Space.sm),
        Text(complaint.description, style: theme.bodyMedium?.copyWith(height: 1.55)),
        if (address != null && address.isNotEmpty) InfoRow(label: s.exactAddress, value: address, icon: Icons.home_outlined),
        if (landmark != null && landmark.isNotEmpty) InfoRow(label: s.landmark, value: landmark, icon: Icons.flag_outlined),
        if (complaint.attachments.isNotEmpty) ...[
          const SizedBox(height: Space.xl),
          Text(s.photos, style: theme.titleMedium),
          const SizedBox(height: Space.md),
          _Attachments(files: complaint.attachments),
        ],
        const SizedBox(height: Space.x3),
        Text(s.history, style: theme.titleMedium),
        const SizedBox(height: Space.md),
        _Timeline(events: complaint.timeline, department: department?.name, lang: lang),
      ],
    );
  }
}

/// The five steps as one segmented bar, with the current step named.
class _ProgressBar extends StatelessWidget {
  const _ProgressBar({required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    const steps = 5;
    // CLOSED counts as the last step being done.
    final raw = complaintStepIndex(status);
    final index = raw > steps - 1 ? steps - 1 : raw;
    final color = complaintTone(status).color;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            for (var i = 0; i < steps; i++) ...[
              if (i > 0) const SizedBox(width: Space.xs),
              Expanded(
                child: Container(
                  height: 4,
                  decoration: BoxDecoration(
                    color: i <= index ? color : AppColors.outline,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
            ],
          ],
        ),
        const SizedBox(height: Space.sm),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(s.stepOf(index + 1, steps), style: theme.bodySmall?.copyWith(fontFeatures: tabular)),
            const SizedBox(width: Space.md),
            Expanded(
              child: Text(
                s.complaintStatusHelp(status),
                textAlign: TextAlign.end,
                style: theme.bodySmall?.copyWith(color: AppColors.text2),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class _FeedbackForm extends ConsumerStatefulWidget {
  const _FeedbackForm({required this.complaintId, required this.providerKey});

  final String complaintId;
  final String providerKey;

  @override
  ConsumerState<_FeedbackForm> createState() => _FeedbackFormState();
}

class _FeedbackFormState extends ConsumerState<_FeedbackForm> {
  final _comment = TextEditingController();
  int _rating = 0;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _comment.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final s = S.of(context);
    if (_rating == 0) {
      setState(() => _error = s.errChooseRating);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(complaintsApiProvider).feedback(widget.complaintId, rating: _rating, comment: _comment.text.trim());
      if (!mounted) return;
      showSnack(context, s.thanksForFeedback);
      ref.read(complaintsRevision.notifier).bump();
      ref.invalidate(complaintDetailProvider(widget.providerKey));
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
    final error = _error;
    return Panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(s.rateResolution, style: theme.titleSmall),
          const SizedBox(height: Space.xs),
          Text(s.rateResolutionHint, style: theme.bodySmall),
          const SizedBox(height: Space.md),
          _Stars(value: _rating, onChanged: _busy ? null : (v) => setState(() => _rating = v)),
          if (_rating > 0)
            Padding(
              padding: const EdgeInsets.only(top: Space.xs),
              child: Text(s.ratingWord(_rating), style: theme.bodySmall?.copyWith(color: AppColors.text2)),
            ),
          const SizedBox(height: Space.md),
          TextField(
            controller: _comment,
            minLines: 2,
            maxLines: 5,
            maxLength: 1000,
            textCapitalization: TextCapitalization.sentences,
            decoration: fieldDecoration(context, hint: s.feedbackCommentHint, counterText: ''),
          ),
          if (error != null) InlineError(error),
          const SizedBox(height: Space.md),
          BusyButton(label: s.sendFeedback, busy: _busy, onPressed: _send),
        ],
      ),
    );
  }
}

class _Stars extends StatelessWidget {
  const _Stars({required this.value, required this.onChanged});

  final int value;
  final ValueChanged<int>? onChanged;
  static const double size = 32;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final change = onChanged;
    return Row(
      children: [
        for (var i = 1; i <= 5; i++)
          Semantics(
            button: change != null,
            selected: i <= value,
            label: s.ratingWord(i),
            child: InkResponse(
              onTap: change == null ? null : () => change(i),
              radius: 24,
              child: SizedBox(
                width: kTouch,
                height: kTouch,
                child: Icon(
                  i <= value ? Icons.star_rounded : Icons.star_outline_rounded,
                  size: size,
                  color: i <= value ? AppColors.warning : AppColors.outlineStrong,
                ),
              ),
            ),
          ),
      ],
    );
  }
}

class _GivenFeedback extends StatelessWidget {
  const _GivenFeedback({required this.rating, required this.comment});

  final int rating;
  final String? comment;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final text = comment;
    return Panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(s.yourRating, style: theme.titleSmall),
          const SizedBox(height: Space.xs),
          Row(
            children: [
              for (var i = 1; i <= 5; i++)
                Icon(
                  i <= rating ? Icons.star_rounded : Icons.star_outline_rounded,
                  size: 20,
                  color: i <= rating ? AppColors.warning : AppColors.outlineStrong,
                ),
              const SizedBox(width: Space.sm),
              Text(s.ratingWord(rating), style: theme.bodySmall),
            ],
          ),
          if (text != null && text.isNotEmpty) ...[
            const SizedBox(height: Space.sm),
            Text(text, style: theme.bodyMedium?.copyWith(color: AppColors.text2)),
          ],
        ],
      ),
    );
  }
}

class _Attachments extends ConsumerWidget {
  const _Attachments({required this.files});

  final List<FileView> files;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    return Wrap(
      spacing: Space.sm,
      runSpacing: Space.sm,
      children: [
        for (final f in files)
          Semantics(
            button: true,
            label: f.originalName,
            child: Material(
              color: AppColors.raised,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(Radii.control),
                side: const BorderSide(color: AppColors.outline),
              ),
              clipBehavior: Clip.antiAlias,
              child: InkWell(
                onTap: () async {
                  if (f.isImage) {
                    // Signed links expire after ten minutes; get a new one.
                    final url = await freshFileUrl(ref.read(apiClientProvider), f);
                    if (context.mounted) await showImageViewer(context, url);
                  } else {
                    final ok = await openStoredFile(ref.read(apiClientProvider), f);
                    if (!ok && context.mounted) showSnack(context, s.couldNotOpenFile);
                  }
                },
                child: SizedBox(
                  width: 96,
                  height: 96,
                  child: f.isImage
                      ? Image.network(
                          absoluteUrl(f.url),
                          fit: BoxFit.cover,
                          cacheWidth: 288,
                          errorBuilder: (context, error, stack) =>
                              const Icon(Icons.broken_image_outlined, size: 20, color: AppColors.text3),
                        )
                      : const Icon(Icons.picture_as_pdf_outlined, size: 22, color: AppColors.text2),
                ),
              ),
            ),
          ),
      ],
    );
  }
}

class _Timeline extends StatelessWidget {
  const _Timeline({required this.events, required this.department, required this.lang});

  final List<ComplaintEvent> events;
  final String? department;
  final AppLang lang;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    if (events.isEmpty) return Text(s.noUpdatesYet, style: theme.bodySmall);
    // Newest first, the way a register is read back.
    final ordered = events.reversed.toList();
    return Column(
      children: [
        for (var i = 0; i < ordered.length; i++)
          _TimelineRow(
            event: ordered[i],
            first: i == 0,
            last: i == ordered.length - 1,
            department: department,
            lang: lang,
          ),
      ],
    );
  }
}

class _TimelineRow extends StatelessWidget {
  const _TimelineRow({
    required this.event,
    required this.first,
    required this.last,
    required this.department,
    required this.lang,
  });

  final ComplaintEvent event;
  final bool first;
  final bool last;
  final String? department;
  final AppLang lang;

  /// System messages are written in English by the server; office notes are
  /// shown as the office typed them.
  String? _message(S s) {
    switch (event.type) {
      case 'CREATED':
        return lang == AppLang.en ? event.message : s.timelineCreated;
      case 'ASSIGNED':
        return lang == AppLang.en ? event.message : s.timelineAssigned(department);
      default:
        return event.message;
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final to = event.toStatus;
    final title = to != null ? s.complaintStatus(to) : s.timelineType(event.type);
    final tone = to != null ? complaintTone(to) : Tone.submitted;
    final message = _message(s);
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            width: 20,
            child: Column(
              children: [
                Container(width: 1, height: 6, color: first ? const Color(0x00000000) : AppColors.outline),
                Container(
                  width: 10,
                  height: 10,
                  decoration: BoxDecoration(
                    color: first ? tone.color : AppColors.surface,
                    shape: BoxShape.circle,
                    border: Border.all(color: tone.color, width: 2),
                  ),
                ),
                Expanded(child: Container(width: 1, color: last ? const Color(0x00000000) : AppColors.outline)),
              ],
            ),
          ),
          const SizedBox(width: Space.md),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(bottom: last ? 0 : Space.xl),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: theme.titleSmall),
                  const SizedBox(height: 2),
                  Text(
                    event.byOffice ? '${fmtDateTime(event.createdAt, lang)} · ${s.byTheOffice}' : fmtDateTime(event.createdAt, lang),
                    style: theme.bodySmall,
                  ),
                  if (message != null && message.isNotEmpty) ...[
                    const SizedBox(height: Space.xs + 2),
                    Text(message, style: theme.bodyMedium?.copyWith(color: AppColors.text2)),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
