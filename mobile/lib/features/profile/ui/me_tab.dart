import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/auth/auth_controller.dart';
import '../../../core/config.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/brand.dart';
import '../../../core/widgets/dialogs.dart';
import '../../../core/widgets/menu.dart';
import '../../../core/widgets/states.dart';
import 'language_sheet.dart';

/// The "Me" tab: the account, the user's records and privacy controls.
class MeTab extends ConsumerWidget {
  const MeTab({super.key});

  Future<void> _signOut(BuildContext context, WidgetRef ref) async {
    final s = S.of(context);
    final ok = await confirmAction(
      context,
      title: s.signOutTitle,
      message: s.signOutBody,
      confirmLabel: s.signOut,
    );
    if (!ok || !context.mounted) return;
    await ref.read(authControllerProvider.notifier).signOut();
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final user = ref.watch(currentUserProvider);
    final lang = ref.watch(localeControllerProvider);
    if (user == null) return const Scaffold(body: LoadingView());
    final locality = user.citizenProfile?.locality.name;

    return Scaffold(
      appBar: buildAppBar(context, title: s.me, automaticallyImplyLeading: false),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(Space.page, Space.sm, Space.page, Space.x5),
        children: [
          Row(
            children: [
              Container(
                width: 52,
                height: 52,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: AppColors.accentWash,
                  borderRadius: BorderRadius.circular(Radii.card),
                ),
                child: Text(
                  user.name.isEmpty ? '?' : user.name.characters.first.toUpperCase(),
                  style: theme.titleLarge?.copyWith(color: AppColors.accent),
                ),
              ),
              const SizedBox(width: Space.lg),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(user.name, style: theme.titleLarge),
                    const SizedBox(height: 2),
                    Text(fmtPhone(user.phone), style: theme.bodyMedium?.copyWith(color: AppColors.text2)),
                    Text(
                      [user.isStudent ? s.roleStudent : s.roleCitizen, if (locality != null && locality.isNotEmpty) locality]
                          .join(' · '),
                      style: theme.bodySmall,
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: Space.xxl),
          MenuGroup(
            title: s.account,
            children: [
              MenuRow(icon: Icons.person_outline, label: s.editDetails, onTap: () => context.push('/profile/edit')),
              MenuRow(
                icon: Icons.school_outlined,
                label: user.studentProfile == null ? s.addStudentProfile : s.studentProfile,
                onTap: () => context.push('/profile/student'),
              ),
              MenuRow(
                icon: Icons.translate,
                label: s.language,
                value: lang.nativeName,
                onTap: () => showLanguageSheet(context),
              ),
            ],
          ),
          const SizedBox(height: Space.xl),
          MenuGroup(
            title: s.myRecords,
            children: [
              MenuRow(icon: Icons.report_outlined, label: s.myComplaints, onTap: () => context.go('/grievances')),
              MenuRow(icon: Icons.event_note_outlined, label: s.appointments, onTap: () => context.push('/appointments')),
              MenuRow(icon: Icons.event_available_outlined, label: s.myRegistrations, onTap: () => context.push('/events/mine')),
              if (user.isStudent) ...[
                MenuRow(icon: Icons.work_outline, label: s.myApplications, onTap: () => context.push('/applications')),
                MenuRow(
                  icon: Icons.workspace_premium_outlined,
                  label: s.certificates,
                  onTap: () => context.push('/certificates'),
                ),
              ],
            ],
          ),
          const SizedBox(height: Space.xl),
          MenuGroup(
            title: s.privacy,
            children: [
              MenuRow(icon: Icons.download_outlined, label: s.downloadMyData, onTap: () => context.push('/profile/data')),
              MenuRow(icon: Icons.delete_outline, label: s.deleteAccount, onTap: () => context.push('/profile/delete')),
            ],
          ),
          const SizedBox(height: Space.xl),
          MenuGroup(
            children: [
              MenuRow(icon: Icons.info_outline, label: s.aboutApp, onTap: () => context.push('/about')),
              MenuRow(
                icon: Icons.logout,
                label: s.signOut,
                destructive: true,
                onTap: () => _signOut(context, ref),
              ),
            ],
          ),
          const SizedBox(height: Space.x3),
          Text(s.versionLabel(appVersion), textAlign: TextAlign.center, style: theme.labelSmall),
          const SizedBox(height: Space.xs),
          const DeveloperCredit(),
        ],
      ),
    );
  }
}
