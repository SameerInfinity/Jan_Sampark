import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/states.dart';
import '../data/events_api.dart';
import 'event_card.dart';

/// Events the user has registered for, newest first.
class MyEventsScreen extends ConsumerWidget {
  const MyEventsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    return Scaffold(
      appBar: buildAppBar(context, title: s.myRegistrations, bordered: true),
      body: AsyncBody<List<PublicEvent>>(
        value: ref.watch(myEventsProvider),
        onRetry: () => ref.invalidate(myEventsProvider),
        builder: (events) {
          final active = events.where((e) => e.myRegistration?.active ?? false).toList();
          return RefreshIndicator(
            onRefresh: () {
              ref.invalidate(myEventsProvider);
              return ref.read(myEventsProvider.future);
            },
            child: active.isEmpty
                ? ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    children: [EmptyView(icon: Icons.event_available_outlined, title: s.noRegistrations, message: s.noRegistrationsHint)],
                  )
                : ListView.separated(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(Space.page, Space.lg, Space.page, Space.x5),
                    itemCount: active.length,
                    separatorBuilder: (context, index) => const SizedBox(height: Space.sm),
                    itemBuilder: (context, index) => EventCard(event: active[index]),
                  ),
          );
        },
      ),
    );
  }
}
