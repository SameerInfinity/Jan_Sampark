import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/push/push_service.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/revision.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/dialogs.dart';
import '../../../core/widgets/paged_list.dart';
import '../../../core/widgets/states.dart';
import '../data/notifications_api.dart';

class NotificationsScreen extends ConsumerStatefulWidget {
  const NotificationsScreen({super.key});

  @override
  ConsumerState<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends ConsumerState<NotificationsScreen> {
  final _controller = PagedListController();

  /// Read on this screen; shown as read without reloading the list.
  final Set<String> _read = <String>{};

  /// Newest notification shown so far, by server time.
  DateTime? _newestSeen;

  /// After "Mark all read", everything up to this server time is read. Rows
  /// that arrive later through pull-to-refresh carry their own state.
  DateTime? _allReadUpTo;

  bool _isUnread(AppNotification n) {
    if (!n.unread || _read.contains(n.id)) return false;
    final upTo = _allReadUpTo;
    return upTo == null || n.createdAt.isAfter(upTo);
  }

  void _noteSeen(AppNotification n) {
    final newest = _newestSeen;
    if (newest == null || n.createdAt.isAfter(newest)) _newestSeen = n.createdAt;
  }

  Future<void> _open(AppNotification n) async {
    if (_isUnread(n)) {
      setState(() => _read.add(n.id));
      try {
        await ref.read(notificationsApiProvider).markRead(n.id);
        if (mounted) ref.read(notificationsRevision.notifier).bump();
      } catch (e) {
        debugPrint('Could not mark the notification read: $e');
      }
    }
    if (!mounted) return;
    final route = routeForNotification(n.data);
    if (route != null) context.push(route);
  }

  Future<void> _readAll() async {
    final s = S.of(context);
    try {
      await ref.read(notificationsApiProvider).markAllRead();
      if (!mounted) return;
      setState(() => _allReadUpTo = _newestSeen ?? DateTime.now().toUtc());
      ref.read(notificationsRevision.notifier).bump();
    } catch (e) {
      if (mounted) showSnack(context, s.errorText(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final api = ref.watch(notificationsApiProvider);
    final unread = ref.watch(unreadCountProvider).valueOrNull ?? 0;
    return Scaffold(
      appBar: buildAppBar(
        context,
        title: s.notifications,
        bordered: true,
        actions: [
          if (unread > 0) TextButton(onPressed: _readAll, child: Text(s.markAllRead)),
          const SizedBox(width: Space.sm),
        ],
      ),
      body: PagedList<AppNotification>(
        controller: _controller,
        fetch: (page) => api.list(page: page),
        padding: const EdgeInsets.only(bottom: Space.x5),
        gap: 0,
        itemBuilder: (context, n) {
          _noteSeen(n);
          return _NotificationRow(
            notification: n,
            unread: _isUnread(n),
            onTap: () => _open(n),
          );
        },
        emptyBuilder: (context) => EmptyView(
          icon: Icons.notifications_none,
          title: s.noNotifications,
          message: s.noNotificationsHint,
        ),
      ),
    );
  }
}

IconData _iconFor(String type) => switch (type) {
      'COMPLAINT_UPDATE' => Icons.report_outlined,
      'APPLICATION_UPDATE' => Icons.work_outline,
      'APPOINTMENT_UPDATE' => Icons.event_note_outlined,
      'EVENT_UPDATE' => Icons.event_outlined,
      'ANNOUNCEMENT' => Icons.campaign_outlined,
      _ => Icons.notifications_none,
    };

class _NotificationRow extends ConsumerWidget {
  const _NotificationRow({required this.notification, required this.unread, required this.onTap});

  final AppNotification notification;
  final bool unread;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final n = notification;
    return Material(
      color: unread ? AppColors.surface : AppColors.page,
      child: InkWell(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.fromLTRB(Space.page, Space.lg, Space.page, Space.lg),
          decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: AppColors.outline))),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(_iconFor(n.type), size: 20, color: unread ? AppColors.accent : AppColors.text3),
              const SizedBox(width: Space.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      n.title,
                      style: theme.titleSmall?.copyWith(fontWeight: unread ? FontWeight.w600 : FontWeight.w500),
                    ),
                    const SizedBox(height: 2),
                    Text(n.body, style: theme.bodyMedium?.copyWith(color: AppColors.text2)),
                    const SizedBox(height: Space.xs),
                    Text(fmtDateTime(n.createdAt, lang), style: theme.bodySmall),
                  ],
                ),
              ),
              if (unread)
                Padding(
                  padding: const EdgeInsets.only(left: Space.sm, top: 6),
                  child: Container(
                    width: 8,
                    height: 8,
                    decoration: const BoxDecoration(color: AppColors.accent, shape: BoxShape.circle),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
