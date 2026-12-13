import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/l10n/app_lang.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/revision.dart';
import '../../../core/utils/validators.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/buttons.dart';
import '../../../core/widgets/dialogs.dart';
import '../../../core/widgets/form_fields.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/pills.dart';
import '../../../core/widgets/segmented.dart';
import '../../../core/widgets/states.dart';
import '../../complaints/data/complaints_api.dart';
import '../data/appointments_api.dart';

final _linkableComplaintsProvider = FutureProvider.autoDispose<List<ComplaintSummary>>((ref) async {
  ref.watch(localeControllerProvider);
  final page = await ref.watch(complaintsApiProvider).list(filter: ComplaintFilter.all);
  return page.items;
});

enum _Mode { slot, date }

/// Request a meeting at the MLA office.
class NewAppointmentScreen extends ConsumerStatefulWidget {
  const NewAppointmentScreen({super.key});

  @override
  ConsumerState<NewAppointmentScreen> createState() => _NewAppointmentScreenState();
}

class _NewAppointmentScreenState extends ConsumerState<NewAppointmentScreen> {
  final _purpose = TextEditingController();
  String? _reason;
  _Mode? _mode;
  String? _day;
  AppointmentSlot? _slot;
  DateTime? _date;
  int _people = 1;
  ComplaintSummary? _complaint;
  bool _busy = false;
  Map<String, String> _errors = const <String, String>{};
  String? _formError;

  @override
  void dispose() {
    _purpose.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    // The office keeps India time: "today" is today in IST, not on the device.
    final today = todayIst();
    final start = DateTime(today.year, today.month, today.day);
    final last = start.add(const Duration(days: 60));
    final current = _date;
    // An earlier pick can fall before firstDate if the screen stayed open past midnight.
    final initial = current != null && !current.isBefore(start) && !current.isAfter(last)
        ? current
        : start.add(const Duration(days: 1));
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: start,
      lastDate: last,
    );
    if (picked == null || !mounted) return;
    setState(() {
      _date = picked;
      _errors = Map<String, String>.of(_errors)..remove('preferredDate');
    });
  }

  Future<void> _pickComplaint() async {
    final s = S.of(context);
    final picked = await showModalBottomSheet<ComplaintSummary>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (sheetContext) => SheetBody(
        title: s.linkComplaint,
        child: Consumer(
          builder: (context, ref, _) {
            final value = ref.watch(_linkableComplaintsProvider);
            return value.when(
              loading: () => const LoadingView(),
              error: (e, _) => ErrorView(error: e, compact: true, onRetry: () => ref.invalidate(_linkableComplaintsProvider)),
              data: (items) => items.isEmpty
                  ? EmptyView(title: s.noComplaints)
                  : ConstrainedBox(
                      constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.6),
                      child: ListView(
                        shrinkWrap: true,
                        children: [
                          for (final c in items)
                            ListTile(
                              contentPadding: EdgeInsets.zero,
                              title: Text(c.title, maxLines: 1, overflow: TextOverflow.ellipsis),
                              subtitle: Text(c.trackingId, style: AppType.mono(size: 12, color: AppColors.text3)),
                              onTap: () => Navigator.of(sheetContext).pop(c),
                            ),
                        ],
                      ),
                    ),
            );
          },
        ),
      ),
    );
    if (picked == null || !mounted) return;
    setState(() => _complaint = picked);
  }

  Map<String, String> _validate(S s, _Mode mode) {
    final e = <String, String>{};
    if (_reason == null) e['reason'] = s.errChooseReason;
    if (mode == _Mode.slot && _slot == null) e['slotId'] = s.errChooseSlot;
    if (mode == _Mode.date && _date == null) e['preferredDate'] = s.errChooseDate;
    if (!Valid.length(_purpose.text, 10, 1500)) e['purpose'] = s.errPurposeLength;
    return e;
  }

  Future<void> _submit(_Mode mode) async {
    final s = S.of(context);
    final errors = _validate(s, mode);
    setState(() {
      _errors = errors;
      _formError = errors.isEmpty ? null : s.errFixFields;
    });
    if (errors.isNotEmpty) return;
    final reason = _reason;
    if (reason == null) return;
    final slot = mode == _Mode.slot ? _slot : null;
    final date = _date;
    final preferred = slot != null ? isoDay(toIst(slot.startsAt)) : (date == null ? null : isoDay(date));
    if (preferred == null) return;

    FocusScope.of(context).unfocus();
    setState(() => _busy = true);
    try {
      final created = await ref.read(appointmentsApiProvider).request(
            reason: reason,
            purpose: _purpose.text.trim(),
            preferredDate: preferred,
            slotId: slot?.id,
            peopleCount: _people,
            relatedComplaintId: reason == 'GRIEVANCE_FOLLOW_UP' ? _complaint?.id : null,
          );
      if (!mounted) return;
      ref.read(appointmentsRevision.notifier).bump();
      showSnack(context, s.appointmentRequested);
      context.pushReplacement('/appointments/${created.id}');
    } on ApiException catch (e) {
      if (!mounted) return;
      final slotGone = e.code == 'SLOT_FULL' || e.code == 'INVALID_SLOT';
      if (slotGone) ref.invalidate(slotsProvider);
      setState(() {
        // The chosen slot can no longer be booked; sending it again would fail the same way.
        if (slotGone) _slot = null;
        _errors = e.fields.map((key, value) => MapEntry(key, s.serverFieldError(value)));
        _formError = s.errorText(e);
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _formError = s.errorText(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    return Scaffold(
      appBar: buildAppBar(context, title: s.requestAppointment, bordered: true),
      body: AsyncBody<SlotsAndReasons>(
        value: ref.watch(slotsProvider),
        onRetry: () => ref.invalidate(slotsProvider),
        builder: _form,
      ),
    );
  }

  Widget _form(SlotsAndReasons data) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final open = data.slots.where((x) => x.available > 0).toList();
    final mode = _mode ?? (open.isEmpty ? _Mode.date : _Mode.slot);
    final formError = _formError;
    final complaint = _complaint;
    final date = _date;

    // Slots grouped by their IST day, in order.
    final days = <String, List<AppointmentSlot>>{};
    for (final slot in data.slots) {
      days.putIfAbsent(isoDay(toIst(slot.startsAt)), () => <AppointmentSlot>[]).add(slot);
    }
    final dayKeys = days.keys.toList();
    final day = (_day != null && days.containsKey(_day)) ? _day! : (dayKeys.isEmpty ? null : dayKeys.first);

    return ListView(
      padding: const EdgeInsets.fromLTRB(0, Space.xl, 0, Space.x5),
      children: [
        _Padded(child: Text(s.appointmentIntro, style: theme.bodyMedium?.copyWith(color: AppColors.text2))),
        const SizedBox(height: Space.xxl),
        _Padded(child: FieldLabel(s.reasonForVisit)),
        _Padded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final r in data.reasons)
                _ChoiceRow(
                  label: r.label.isEmpty ? s.appointmentReason(r.value) : r.label,
                  selected: _reason == r.value,
                  onTap: () => setState(() {
                    _reason = r.value;
                    _errors = Map<String, String>.of(_errors)..remove('reason');
                  }),
                ),
              if (_errors['reason'] != null) InlineError(_errors['reason']!),
            ],
          ),
        ),
        if (_reason == 'GRIEVANCE_FOLLOW_UP') ...[
          const SizedBox(height: Space.lg),
          _Padded(child: FieldLabel(s.whichComplaint, optional: true)),
          _Padded(
            child: PickerField(
              value: complaint == null ? null : '${complaint.trackingId} · ${complaint.title}',
              placeholder: s.linkComplaint,
              icon: Icons.link,
              onTap: _pickComplaint,
            ),
          ),
        ],
        const SizedBox(height: Space.xxl),
        _Padded(child: FieldLabel(s.when)),
        _Padded(
          child: Segmented<_Mode>(
            segments: [(_Mode.slot, s.pickSlot), (_Mode.date, s.suggestDate)],
            value: mode,
            onChanged: (m) => setState(() => _mode = m),
          ),
        ),
        const SizedBox(height: Space.md),
        if (mode == _Mode.slot) ...[
          if (dayKeys.isEmpty)
            _Padded(child: NoteBox(child: Text(s.noSlots)))
          else ...[
            PillRow(
              children: [
                for (final k in dayKeys)
                  FilterPill(
                    label: fmtShortDay(days[k]!.first.startsAt, lang),
                    selected: k == day,
                    // A slot on another day would be booked out of sight.
                    onTap: () => setState(() {
                      if (k != day) _slot = null;
                      _day = k;
                    }),
                  ),
              ],
            ),
            const SizedBox(height: Space.sm),
            if (day != null)
              _Padded(
                child: Wrap(
                  spacing: Space.sm,
                  runSpacing: Space.sm,
                  children: [
                    for (final slot in days[day]!)
                      _SlotChip(
                        slot: slot,
                        lang: lang,
                        selected: _slot?.id == slot.id,
                        onTap: slot.available > 0
                            ? () => setState(() {
                                  _slot = slot;
                                  _errors = Map<String, String>.of(_errors)..remove('slotId');
                                })
                            : null,
                      ),
                  ],
                ),
              ),
            if (_slot != null && _slot!.location.isNotEmpty)
              _Padded(
                child: Padding(
                  padding: const EdgeInsets.only(top: Space.md),
                  child: Row(
                    children: [
                      const Icon(Icons.place_outlined, size: 16, color: AppColors.text3),
                      const SizedBox(width: Space.xs),
                      Expanded(child: Text(_slot!.location, style: theme.bodySmall)),
                    ],
                  ),
                ),
              ),
          ],
          if (_errors['slotId'] != null) _Padded(child: InlineError(_errors['slotId']!)),
        ] else ...[
          _Padded(
            child: PickerField(
              value: date == null ? null : fmtCalendarDate(DateTime.utc(date.year, date.month, date.day), lang),
              placeholder: s.chooseDate,
              icon: Icons.calendar_today_outlined,
              error: _errors['preferredDate'],
              onTap: _pickDate,
            ),
          ),
          const SizedBox(height: Space.sm),
          _Padded(child: Text(s.suggestDateHint, style: theme.bodySmall)),
        ],
        const SizedBox(height: Space.xxl),
        _Padded(
          child: Row(
            children: [
              Expanded(child: Text(s.howManyPeople, style: theme.titleSmall)),
              IconButton(
                tooltip: s.fewer,
                onPressed: _people > 1 ? () => setState(() => _people -= 1) : null,
                icon: const Icon(Icons.remove_circle_outline, size: 22),
              ),
              SizedBox(
                width: 28,
                child: Text('$_people', textAlign: TextAlign.center, style: AppType.mono(size: 16, color: AppColors.text)),
              ),
              IconButton(
                tooltip: s.more,
                onPressed: _people < 20 ? () => setState(() => _people += 1) : null,
                icon: const Icon(Icons.add_circle_outline, size: 22),
              ),
            ],
          ),
        ),
        const SizedBox(height: Space.lg),
        _Padded(
          child: LabeledField(
            label: s.purposeOfVisit,
            child: TextField(
              controller: _purpose,
              minLines: 3,
              maxLines: 8,
              maxLength: 1500,
              textCapitalization: TextCapitalization.sentences,
              decoration: fieldDecoration(context, hint: s.purposeHint, error: _errors['purpose']),
            ),
          ),
        ),
        const SizedBox(height: Space.lg),
        if (formError != null) _Padded(child: InlineError(formError)),
        const SizedBox(height: Space.sm),
        _Padded(child: BusyButton(label: s.sendRequest, busy: _busy, onPressed: () => _submit(mode))),
        const SizedBox(height: Space.md),
        _Padded(
          child: Text(s.appointmentNote, style: theme.bodySmall, textAlign: TextAlign.center),
        ),
      ],
    );
  }
}

class _Padded extends StatelessWidget {
  const _Padded({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) =>
      Padding(padding: const EdgeInsets.symmetric(horizontal: Space.page), child: child);
}

/// A full-width radio-style row.
class _ChoiceRow extends StatelessWidget {
  const _ChoiceRow({required this.label, required this.selected, required this.onTap});

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: Space.sm),
      child: Panel(
        padding: const EdgeInsets.symmetric(horizontal: Space.lg, vertical: Space.md),
        color: selected ? AppColors.accentWash : AppColors.surface,
        borderColor: selected ? AppColors.accent : AppColors.outline,
        radius: Radii.control,
        onTap: onTap,
        child: Row(
          children: [
            Expanded(child: Text(label, style: theme.bodyMedium?.copyWith(color: selected ? AppColors.accent : AppColors.text))),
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

class _SlotChip extends StatelessWidget {
  const _SlotChip({required this.slot, required this.lang, required this.selected, required this.onTap});

  final AppointmentSlot slot;
  final AppLang lang;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final full = slot.available <= 0;
    return Semantics(
      button: true,
      selected: selected,
      enabled: !full,
      child: Material(
        color: selected ? AppColors.accent : (full ? AppColors.raised : AppColors.surface),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(Radii.control),
          side: BorderSide(color: selected ? AppColors.accent : AppColors.outlineStrong),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Container(
            width: 104,
            padding: const EdgeInsets.symmetric(vertical: Space.sm),
            child: Column(
              children: [
                Text(
                  fmtTime(slot.startsAt, lang),
                  style: AppType.mono(
                    size: 15,
                    weight: FontWeight.w500,
                    color: selected ? AppColors.white : (full ? AppColors.text3 : AppColors.text),
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  full ? s.slotFull : s.slotLeft(slot.available),
                  style: theme.labelSmall?.copyWith(color: selected ? AppColors.white : AppColors.text3),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
