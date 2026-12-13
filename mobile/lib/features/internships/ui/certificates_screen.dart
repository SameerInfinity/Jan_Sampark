import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/providers.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/launch.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/buttons.dart';
import '../../../core/widgets/dialogs.dart';
import '../../../core/widgets/docket.dart';
import '../../../core/widgets/states.dart';
import '../data/internships_api.dart';

/// Completion certificates the student has earned.
class CertificatesScreen extends ConsumerWidget {
  const CertificatesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    return Scaffold(
      appBar: buildAppBar(context, title: s.certificates, bordered: true),
      body: AsyncBody<List<CertificateRef>>(
        value: ref.watch(certificatesProvider),
        onRetry: () => ref.invalidate(certificatesProvider),
        builder: (items) => RefreshIndicator(
          onRefresh: () {
            ref.invalidate(certificatesProvider);
            return ref.read(certificatesProvider.future);
          },
          child: items.isEmpty
              ? ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  children: [
                    EmptyView(
                      icon: Icons.workspace_premium_outlined,
                      title: s.noCertificates,
                      message: s.noCertificatesHint,
                    ),
                  ],
                )
              : ListView.separated(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.fromLTRB(Space.page, Space.lg, Space.page, Space.x5),
                  itemCount: items.length,
                  separatorBuilder: (context, index) => const SizedBox(height: Space.lg),
                  itemBuilder: (context, index) => CertificateCard(certificate: items[index]),
                ),
        ),
      ),
    );
  }
}

/// A certificate as a stub: number on top, the verification code to share
/// with an employer, and a button for the PDF.
class CertificateCard extends ConsumerWidget {
  const CertificateCard({super.key, required this.certificate, this.title});

  final CertificateRef certificate;

  /// The internship title, when the list did not carry it.
  final String? title;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final c = certificate;
    final file = c.file;
    final name = c.internshipTitle ?? title;
    final issued = c.issuedAt;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ReceiptStub(
          label: s.certificateNumber,
          number: c.certificateNo,
          copyHint: s.copied,
          status: name == null ? null : Text(name, style: theme.titleSmall),
          rows: [
            if (issued != null) (s.issuedOn, fmtDate(issued, lang)),
            if (c.applicationReferenceNo != null) (s.applicationNumber, c.applicationReferenceNo!),
          ],
        ),
        const SizedBox(height: Space.sm),
        Container(
          padding: const EdgeInsets.fromLTRB(Space.lg, Space.sm, Space.xs, Space.sm),
          decoration: BoxDecoration(color: AppColors.raised, borderRadius: BorderRadius.circular(Radii.control)),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(s.verificationCode, style: theme.labelSmall),
                    const SizedBox(height: 2),
                    Text(c.verificationCode, style: AppType.mono(size: 17, weight: FontWeight.w500, color: AppColors.text, letterSpacing: 1)),
                  ],
                ),
              ),
              IconButton(
                tooltip: s.copyCode,
                onPressed: () async {
                  await Clipboard.setData(ClipboardData(text: c.verificationCode));
                  if (context.mounted) showSnack(context, s.copied);
                },
                icon: const Icon(Icons.copy_outlined, size: 18, color: AppColors.text2),
              ),
            ],
          ),
        ),
        const SizedBox(height: Space.xs),
        Text(s.verificationHint, style: theme.bodySmall),
        if (file != null) ...[
          const SizedBox(height: Space.md),
          SecondaryButton(
            label: s.openCertificate,
            icon: Icons.picture_as_pdf_outlined,
            onPressed: () async {
              final ok = await openStoredFile(ref.read(apiClientProvider), file);
              if (!ok && context.mounted) showSnack(context, s.couldNotOpenFile);
            },
          ),
        ],
      ],
    );
  }
}
