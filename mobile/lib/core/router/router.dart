import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../features/about/ui/about_screen.dart';
import '../../features/announcements/ui/announcement_detail_screen.dart';
import '../../features/announcements/ui/updates_tab.dart';
import '../../features/appointments/ui/appointment_detail_screen.dart';
import '../../features/appointments/ui/appointments_screen.dart';
import '../../features/appointments/ui/new_appointment_screen.dart';
import '../../features/auth/ui/otp_screen.dart';
import '../../features/auth/ui/phone_screen.dart';
import '../../features/auth/ui/register_screen.dart';
import '../../features/complaints/data/complaints_api.dart';
import '../../features/complaints/ui/complaint_detail_screen.dart';
import '../../features/complaints/ui/complaint_submitted_screen.dart';
import '../../features/complaints/ui/grievances_tab.dart';
import '../../features/complaints/ui/new_complaint_screen.dart';
import '../../features/complaints/ui/track_screen.dart';
import '../../features/events/ui/event_detail_screen.dart';
import '../../features/events/ui/my_events_screen.dart';
import '../../features/home/ui/home_screen.dart';
import '../../features/home/ui/home_shell.dart';
import '../../features/internships/ui/application_detail_screen.dart';
import '../../features/internships/ui/applications_screen.dart';
import '../../features/internships/ui/apply_screen.dart';
import '../../features/internships/ui/certificates_screen.dart';
import '../../features/internships/ui/internship_detail_screen.dart';
import '../../features/internships/ui/internships_screen.dart';
import '../../features/notifications/ui/notifications_screen.dart';
import '../../features/onboarding/ui/language_screen.dart';
import '../../features/onboarding/ui/onboarding_screen.dart';
import '../../features/onboarding/ui/splash_screen.dart';
import '../../features/profile/ui/data_export_screen.dart';
import '../../features/profile/ui/delete_account_screen.dart';
import '../../features/profile/ui/edit_profile_screen.dart';
import '../../features/profile/ui/me_tab.dart';
import '../../features/profile/ui/student_profile_screen.dart';
import '../../features/schemes/ui/scheme_detail_screen.dart';
import '../../features/schemes/ui/schemes_screen.dart';
import '../auth/auth_controller.dart';
import '../l10n/locale_controller.dart';
import '../l10n/strings.dart';
import '../widgets/states.dart';

final GlobalKey<NavigatorState> rootNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'root');

/// Screens a signed-out user may see.
const Set<String> _publicRoutes = <String>{'/login', '/login/otp', '/register', '/about'};

/// Screens that only make sense before sign-in.
const Set<String> _authRoutes = <String>{'/login', '/login/otp', '/register'};

/// Re-runs the redirect when the session or the first-run steps change.
class _RouterRefresh extends ChangeNotifier {
  _RouterRefresh(Ref ref) {
    ref.listen<AuthStatus>(
      authControllerProvider.select((state) => state.status),
      (previous, next) => notifyListeners(),
    );
    ref.listen<OnboardingState>(onboardingProvider, (previous, next) => notifyListeners());
  }
}

String? _redirect(Ref ref, GoRouterState state) {
  final auth = ref.read(authControllerProvider);
  final firstRun = ref.read(onboardingProvider);
  final location = state.matchedLocation;

  // The splash covers the session restore.
  if (auth.status == AuthStatus.unknown) return location == '/splash' ? null : '/splash';
  if (!firstRun.languageChosen) return location == '/language' ? null : '/language';
  if (!firstRun.onboardingDone) return location == '/onboarding' ? null : '/onboarding';

  if (!auth.isSignedIn) return _publicRoutes.contains(location) ? null : '/login';

  if (_authRoutes.contains(location) || location == '/splash' || location == '/language' || location == '/onboarding') {
    return '/home';
  }
  return null;
}

String _param(GoRouterState state, String name) => state.pathParameters[name] ?? '';

final routerProvider = Provider<GoRouter>((ref) {
  final refresh = _RouterRefresh(ref);
  final router = GoRouter(
    navigatorKey: rootNavigatorKey,
    initialLocation: '/splash',
    refreshListenable: refresh,
    redirect: (context, state) => _redirect(ref, state),
    errorBuilder: (context, state) => const _NotFoundScreen(),
    routes: <RouteBase>[
      GoRoute(path: '/splash', builder: (context, state) => const SplashScreen()),
      GoRoute(path: '/language', builder: (context, state) => const LanguageScreen()),
      GoRoute(path: '/onboarding', builder: (context, state) => const OnboardingScreen()),
      GoRoute(path: '/login', builder: (context, state) => const PhoneScreen()),
      GoRoute(path: '/login/otp', builder: (context, state) => const OtpScreen()),
      GoRoute(path: '/register', builder: (context, state) => const RegisterScreen()),
      GoRoute(path: '/about', builder: (context, state) => const AboutScreen()),
      StatefulShellRoute.indexedStack(
        builder: (context, state, navigationShell) => HomeShell(navigationShell: navigationShell),
        branches: <StatefulShellBranch>[
          StatefulShellBranch(
            routes: <RouteBase>[GoRoute(path: '/home', builder: (context, state) => const HomeScreen())],
          ),
          StatefulShellBranch(
            routes: <RouteBase>[GoRoute(path: '/grievances', builder: (context, state) => const GrievancesTab())],
          ),
          StatefulShellBranch(
            routes: <RouteBase>[GoRoute(path: '/updates', builder: (context, state) => const UpdatesTab())],
          ),
          StatefulShellBranch(
            routes: <RouteBase>[GoRoute(path: '/me', builder: (context, state) => const MeTab())],
          ),
        ],
      ),

      // Complaints. Fixed paths come before /complaints/:id.
      GoRoute(path: '/complaints/new', builder: (context, state) => const NewComplaintScreen()),
      GoRoute(path: '/complaints/track', builder: (context, state) => const TrackScreen()),
      GoRoute(
        path: '/complaints/:id/submitted',
        builder: (context, state) {
          final extra = state.extra;
          return ComplaintSubmittedScreen(
            id: _param(state, 'id'),
            initial: extra is ComplaintDetail ? extra : null,
          );
        },
      ),
      GoRoute(
        path: '/complaints/:id',
        builder: (context, state) => ComplaintDetailScreen(id: _param(state, 'id')),
      ),

      // Schemes, announcements, events.
      GoRoute(path: '/schemes', builder: (context, state) => const SchemesScreen()),
      GoRoute(path: '/schemes/:id', builder: (context, state) => SchemeDetailScreen(id: _param(state, 'id'))),
      GoRoute(
        path: '/announcements/:id',
        builder: (context, state) => AnnouncementDetailScreen(id: _param(state, 'id')),
      ),
      GoRoute(path: '/events/mine', builder: (context, state) => const MyEventsScreen()),
      GoRoute(path: '/events/:id', builder: (context, state) => EventDetailScreen(id: _param(state, 'id'))),

      // Appointments.
      GoRoute(path: '/appointments', builder: (context, state) => const AppointmentsScreen()),
      GoRoute(path: '/appointments/new', builder: (context, state) => const NewAppointmentScreen()),
      GoRoute(
        path: '/appointments/:id',
        builder: (context, state) => AppointmentDetailScreen(id: _param(state, 'id')),
      ),

      // Internships.
      GoRoute(path: '/internships', builder: (context, state) => const InternshipsScreen()),
      GoRoute(
        path: '/internships/:id/apply',
        builder: (context, state) => ApplyScreen(internshipId: _param(state, 'id')),
      ),
      GoRoute(
        path: '/internships/:id',
        builder: (context, state) => InternshipDetailScreen(id: _param(state, 'id')),
      ),
      GoRoute(path: '/applications', builder: (context, state) => const ApplicationsScreen()),
      GoRoute(
        path: '/applications/:id',
        builder: (context, state) => ApplicationDetailScreen(id: _param(state, 'id')),
      ),
      GoRoute(path: '/certificates', builder: (context, state) => const CertificatesScreen()),

      // Notifications and profile.
      GoRoute(path: '/notifications', builder: (context, state) => const NotificationsScreen()),
      GoRoute(path: '/profile/edit', builder: (context, state) => const EditProfileScreen()),
      GoRoute(path: '/profile/student', builder: (context, state) => const StudentProfileScreen()),
      GoRoute(path: '/profile/data', builder: (context, state) => const DataExportScreen()),
      GoRoute(path: '/profile/delete', builder: (context, state) => const DeleteAccountScreen()),
    ],
  );
  ref.onDispose(() {
    router.dispose();
    refresh.dispose();
  });
  return router;
});

class _NotFoundScreen extends StatelessWidget {
  const _NotFoundScreen();

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: EmptyView(
            icon: Icons.explore_off_outlined,
            title: s.pageNotFound,
            actionLabel: s.backToHome,
            onAction: () => context.go('/home'),
          ),
        ),
      ),
    );
  }
}
