import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/widgets/docket.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/status_label.dart';

/// Three calm screens before sign-in. Each shows one real object from the
/// app rather than an illustration.
class OnboardingScreen extends ConsumerStatefulWidget {
  const OnboardingScreen({super.key});

  @override
  ConsumerState<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends ConsumerState<OnboardingScreen> {
  final _pages = PageController();
  int _index = 0;

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  void _finish() => ref.read(onboardingProvider.notifier).finish();

  void _next() {
    if (_index >= 2) {
      _finish();
      return;
    }
    _pages.nextPage(duration: Motion.slow, curve: Motion.ease);
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final pages = <_PageData>[
      _PageData(title: s.onboardTitle1, body: s.onboardBody1, visual: _DocketVisual(s: s)),
      _PageData(title: s.onboardTitle2, body: s.onboardBody2, visual: _ServicesVisual(s: s)),
      _PageData(title: s.onboardTitle3, body: s.onboardBody3, visual: _CertificateVisual(s: s)),
    ];

    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            Align(
              alignment: Alignment.centerRight,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(0, Space.sm, Space.sm, 0),
                child: TextButton(
                  onPressed: _finish,
                  style: TextButton.styleFrom(foregroundColor: AppColors.text2),
                  child: Text(s.skip),
                ),
              ),
            ),
            Expanded(
              child: PageView.builder(
                controller: _pages,
                itemCount: pages.length,
                onPageChanged: (i) => setState(() => _index = i),
                itemBuilder: (context, i) => _OnboardingPage(data: pages[i]),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(Space.page, Space.lg, Space.page, Space.page),
              child: Row(
                children: [
                  for (var i = 0; i < pages.length; i++)
                    AnimatedContainer(
                      duration: Motion.fast,
                      curve: Motion.ease,
                      margin: const EdgeInsets.only(right: Space.sm),
                      width: i == _index ? 20 : 8,
                      height: 8,
                      decoration: BoxDecoration(
                        color: i == _index ? AppColors.text : AppColors.outlineStrong,
                        borderRadius: BorderRadius.circular(4),
                      ),
                    ),
                  const Spacer(),
                  FilledButton(
                    onPressed: _next,
                    child: Text(_index >= 2 ? s.getStarted : s.next),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PageData {
  const _PageData({required this.title, required this.body, required this.visual});

  final String title;
  final String body;
  final Widget visual;
}

class _OnboardingPage extends StatelessWidget {
  const _OnboardingPage({required this.data});

  final _PageData data;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(Space.page, Space.lg, Space.page, Space.lg),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          data.visual,
          const SizedBox(height: Space.x4),
          Text(data.title, style: theme.headlineSmall),
          const SizedBox(height: Space.md),
          Text(data.body, style: theme.bodyLarge?.copyWith(color: AppColors.text2)),
        ],
      ),
    );
  }
}

/// A sample receipt, as the citizen will see it after filing.
class _DocketVisual extends StatelessWidget {
  const _DocketVisual({required this.s});

  final S s;

  @override
  Widget build(BuildContext context) {
    return ReceiptStub(
      label: s.docketNumber,
      number: 'GRV-2026-000421',
      status: StatusLabel(tone: Tone.assigned, label: s.complaintStatus('ASSIGNED'), strong: true),
      rows: [
        (s.category, s.sampleCategory),
        (s.villageOrWard, s.sampleLocality),
      ],
    );
  }
}

class _ServicesVisual extends StatelessWidget {
  const _ServicesVisual({required this.s});

  final S s;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    Widget row(IconData icon, String title, String meta) => Padding(
          padding: const EdgeInsets.symmetric(vertical: Space.md),
          child: Row(
            children: [
              Icon(icon, size: 20, color: AppColors.text2),
              const SizedBox(width: Space.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: theme.titleSmall),
                    Text(meta, style: theme.bodySmall),
                  ],
                ),
              ),
            ],
          ),
        );
    return Panel(
      padding: const EdgeInsets.symmetric(horizontal: Space.lg, vertical: Space.xs),
      child: Column(
        children: [
          row(Icons.groups_outlined, s.sampleEventTitle, s.sampleEventMeta),
          const Hairline(),
          row(Icons.event_available_outlined, s.bookAppointment, s.sampleAppointmentMeta),
          const Hairline(),
          row(Icons.account_balance_outlined, s.schemes, s.sampleSchemeMeta),
        ],
      ),
    );
  }
}

class _CertificateVisual extends StatelessWidget {
  const _CertificateVisual({required this.s});

  final S s;

  @override
  Widget build(BuildContext context) {
    return ReceiptStub(
      label: s.certificateNumber,
      number: 'CERT-2026-00001',
      status: StatusLabel(tone: Tone.resolved, label: s.applicationStatus('COMPLETED'), strong: true),
      rows: [
        (s.internship, s.sampleInternship),
        (s.verificationCode, 'K7J27D2KVA'),
      ],
    );
  }
}
