import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/auth/auth_controller.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/revision.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/form_fields.dart';
import '../../../core/widgets/paged_list.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/pills.dart';
import '../../../core/widgets/states.dart';
import '../../../core/widgets/status_label.dart';
import '../data/internships_api.dart';

/// Internship openings at the MLA office.
class InternshipsScreen extends ConsumerStatefulWidget {
  const InternshipsScreen({super.key});

  @override
  ConsumerState<InternshipsScreen> createState() => _InternshipsScreenState();
}

class _InternshipsScreenState extends ConsumerState<InternshipsScreen> {
  final _search = TextEditingController();
  Timer? _debounce;
  InternshipQuery _query = const InternshipQuery();

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    super.dispose();
  }

  void _onSearch(String value) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () {
      if (!mounted) return;
      setState(() => _query = InternshipQuery(q: value.trim(), mode: _query.mode, paid: _query.paid));
    });
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final lang = ref.watch(localeControllerProvider);
    final revision = ref.watch(applicationsRevision);
    final user = ref.watch(currentUserProvider);
    final isStudent = user?.isStudent ?? false;
    final api = ref.watch(internshipsApiProvider);
    final q = _query;

    return Scaffold(
      appBar: buildAppBar(
        context,
        title: s.internships,
        actions: [
          if (isStudent)
            TextButton(onPressed: () => context.push('/applications'), child: Text(s.myApplications)),
          const SizedBox(width: Space.sm),
        ],
      ),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(Space.page, Space.xs, Space.page, Space.xs),
            child: TextField(
              controller: _search,
              textInputAction: TextInputAction.search,
              onChanged: _onSearch,
              decoration: fieldDecoration(
                context,
                hint: s.searchInternships,
                prefixIcon: const Icon(Icons.search, size: 20, color: AppColors.text3),
              ),
            ),
          ),
          PillRow(
            children: [
              FilterPill(
                label: s.filterAll,
                selected: q.mode == null && q.paid == null,
                onTap: () => setState(() => _query = InternshipQuery(q: q.q)),
              ),
              for (final m in const ['ONSITE', 'REMOTE', 'HYBRID'])
                FilterPill(
                  label: s.workMode(m),
                  selected: q.mode == m,
                  onTap: () => setState(() => _query = InternshipQuery(q: q.q, mode: q.mode == m ? null : m, paid: q.paid)),
                ),
              FilterPill(
                label: s.paid,
                selected: q.paid == true,
                onTap: () => setState(() => _query = InternshipQuery(q: q.q, mode: q.mode, paid: q.paid == true ? null : true)),
              ),
              FilterPill(
                label: s.unpaid,
                selected: q.paid == false,
                onTap: () => setState(() => _query = InternshipQuery(q: q.q, mode: q.mode, paid: q.paid == false ? null : false)),
              ),
            ],
          ),
          Expanded(
            child: PagedList<Internship>(
              key: ValueKey<String>('${q.q}|${q.mode}|${q.paid}|$revision|${lang.code}'),
              fetch: (page) => api.list(q, page: page),
              header: isStudent ? null : const _StudentPrompt(),
              itemBuilder: (context, item) => InternshipCard(internship: item),
              emptyBuilder: (context) => EmptyView(
                icon: Icons.work_outline,
                title: s.noInternships,
                message: s.noInternshipsHint,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Citizens can browse; applying needs a student profile.
class _StudentPrompt extends StatelessWidget {
  const _StudentPrompt();

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: Space.sm),
      child: Panel(
        color: AppColors.accentWash,
        borderColor: AppColors.accentWash,
        onTap: () => context.push('/profile/student'),
        child: Row(
          children: [
            const Icon(Icons.school_outlined, size: 20, color: AppColors.accent),
            const SizedBox(width: Space.md),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(s.studentPromptTitle, style: theme.titleSmall?.copyWith(color: AppColors.accent)),
                  const SizedBox(height: 2),
                  Text(s.studentPromptBody, style: theme.bodySmall?.copyWith(color: AppColors.text2)),
                ],
              ),
            ),
            const Icon(Icons.chevron_right, size: 20, color: AppColors.accent),
          ],
        ),
      ),
    );
  }
}

class InternshipCard extends ConsumerWidget {
  const InternshipCard({super.key, required this.internship});

  final Internship internship;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final i = internship;
    final applied = i.myApplicationStatus;
    final deadline = i.applicationDeadline;
    final stipend = i.stipend;

    return Panel(
      onTap: () => context.push('/internships/${i.id}'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(child: Text(i.code, style: AppType.mono(size: 12, color: AppColors.text3))),
              if (applied != null) StatusLabel(tone: applicationTone(applied), label: s.applicationStatus(applied)),
            ],
          ),
          const SizedBox(height: Space.xs),
          Text(i.title, style: theme.titleSmall),
          const SizedBox(height: 2),
          Text(i.department, style: theme.bodySmall, maxLines: 1, overflow: TextOverflow.ellipsis),
          const SizedBox(height: Space.md),
          Wrap(
            spacing: Space.sm,
            runSpacing: Space.xs,
            children: [
              FactTag(text: s.workMode(i.mode)),
              FactTag(text: s.weeks(i.durationWeeks)),
              FactTag(text: i.isPaid && stipend != null ? s.perMonth(fmtRupees(stipend)) : s.unpaid),
            ],
          ),
          if (deadline != null) ...[
            const SizedBox(height: Space.md),
            Text(s.applyBy(fmtDate(deadline, lang)), style: theme.bodySmall?.copyWith(color: AppColors.text2)),
          ],
        ],
      ),
    );
  }
}

/// A small grey fact: "Remote", "8 weeks", "₹5,000 a month".
class FactTag extends StatelessWidget {
  const FactTag({super.key, required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Space.sm, vertical: 3),
      decoration: BoxDecoration(color: AppColors.raised, borderRadius: BorderRadius.circular(Radii.tag)),
      child: Text(text, style: Theme.of(context).textTheme.labelSmall?.copyWith(color: AppColors.text2)),
    );
  }
}
