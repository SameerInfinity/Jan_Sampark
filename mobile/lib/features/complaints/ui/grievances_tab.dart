import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/revision.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/paged_list.dart';
import '../../../core/widgets/segmented.dart';
import '../../../core/widgets/states.dart';
import '../data/complaints_api.dart';
import 'complaint_card.dart';

/// The "Complaints" tab: the user's own complaints, open first.
class GrievancesTab extends ConsumerStatefulWidget {
  const GrievancesTab({super.key});

  @override
  ConsumerState<GrievancesTab> createState() => _GrievancesTabState();
}

class _GrievancesTabState extends ConsumerState<GrievancesTab> {
  ComplaintFilter _filter = ComplaintFilter.open;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final revision = ref.watch(complaintsRevision);
    final lang = ref.watch(localeControllerProvider);
    final api = ref.watch(complaintsApiProvider);

    return Scaffold(
      appBar: buildAppBar(
        context,
        title: s.myComplaints,
        automaticallyImplyLeading: false,
        actions: [
          IconButton(
            tooltip: s.trackByDocket,
            onPressed: () => context.push('/complaints/track'),
            icon: const Icon(Icons.manage_search),
          ),
          const SizedBox(width: Space.xs),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => context.push('/complaints/new'),
        backgroundColor: AppColors.accent,
        foregroundColor: AppColors.white,
        elevation: 0,
        focusElevation: 0,
        hoverElevation: 0,
        highlightElevation: 0,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.control)),
        icon: const Icon(Icons.add, size: 20),
        label: Text(s.newComplaint),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(Space.page, Space.xs, Space.page, Space.sm),
            child: Segmented<ComplaintFilter>(
              segments: [
                (ComplaintFilter.open, s.filterOpen),
                (ComplaintFilter.resolved, s.filterResolved),
                (ComplaintFilter.all, s.filterAll),
              ],
              value: _filter,
              onChanged: (f) => setState(() => _filter = f),
            ),
          ),
          Expanded(
            child: PagedList<ComplaintSummary>(
              key: ValueKey<String>('${_filter.name}-$revision-${lang.code}'),
              fetch: (page) => api.list(filter: _filter, page: page),
              padding: const EdgeInsets.fromLTRB(Space.page, Space.sm, Space.page, 96),
              itemBuilder: (context, item) => ComplaintCard(complaint: item),
              emptyBuilder: (context) => EmptyView(
                icon: Icons.inbox_outlined,
                title: switch (_filter) {
                  ComplaintFilter.open => s.noOpenComplaints,
                  ComplaintFilter.resolved => s.noResolvedComplaints,
                  ComplaintFilter.all => s.noComplaints,
                },
                message: s.noComplaintsHint,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
