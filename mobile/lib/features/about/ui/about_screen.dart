import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/launch.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/brand.dart';
import '../../../core/widgets/dialogs.dart';
import '../../../core/widgets/menu.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/section.dart';
import '../../public/data/public_api.dart';

/// The office settings accept a bare domain such as "jansampark.in", which
/// cannot be launched without a scheme.
String _webUrl(String site) => site.contains('://') ? site : 'https://$site';

String _siteHost(String site) {
  final host = Uri.tryParse(_webUrl(site))?.host ?? '';
  return host.isEmpty ? site : host;
}

/// wa.me needs the number with its country code: "98765 43210" → 919876543210.
String _waNumber(String raw) {
  var digits = raw.replaceAll(RegExp(r'\D'), '');
  if (digits.length == 11 && digits.startsWith('0')) digits = digits.substring(1);
  return digits.length == 10 ? '91$digits' : digits;
}

class AboutScreen extends ConsumerWidget {
  const AboutScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final config = ref.watch(configProvider);

    Future<void> launch(Future<bool> Function() open) async {
      final ok = await open();
      if (!ok && context.mounted) showSnack(context, s.couldNotOpenLink);
    }

    return Scaffold(
      appBar: buildAppBar(context, title: s.aboutApp, bordered: true),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(Space.page, Space.xxl, Space.page, Space.x5),
        children: [
          const Wordmark(large: true),
          const SizedBox(height: Space.lg),
          Text(s.tagline, style: theme.titleMedium?.copyWith(color: AppColors.text2, height: 1.45)),
          const SizedBox(height: Space.sm),
          Text(s.versionLabel(appVersion), style: theme.bodySmall),
          const SizedBox(height: Space.xxl),
          Text(s.aboutBody, style: theme.bodyMedium?.copyWith(height: 1.55)),
          const SizedBox(height: Space.x3),
          config.when(
            loading: () => const Padding(
              padding: EdgeInsets.all(Space.xl),
              child: Center(child: SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))),
            ),
            error: (e, _) => NoteBox(child: Text(s.officeDetailsUnavailable)),
            data: (c) {
              final o = c.office;
              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(s.contactOffice, style: theme.titleMedium),
                  const SizedBox(height: Space.sm),
                  if (o.officeName.isNotEmpty) Text(o.officeName, style: theme.titleSmall),
                  if (o.mlaName.isNotEmpty || o.constituencyName.isNotEmpty)
                    Text(
                      [o.mlaName, o.constituencyName, o.district].where((x) => x.isNotEmpty).join(' · '),
                      style: theme.bodySmall,
                    ),
                  if (o.officeAddress.isNotEmpty)
                    InfoRow(label: s.address, value: o.officeAddress, icon: Icons.place_outlined),
                  if (o.officeHours.isNotEmpty)
                    InfoRow(label: s.officeHours, value: o.officeHours, icon: Icons.schedule),
                  const SizedBox(height: Space.md),
                  MenuGroup(
                    children: [
                      if (o.helpline.isNotEmpty)
                        MenuRow(
                          icon: Icons.call_outlined,
                          label: s.callHelpline,
                          value: o.helpline,
                          onTap: () => launch(() => callNumber(o.helpline)),
                        ),
                      if (o.whatsapp.isNotEmpty)
                        MenuRow(
                          icon: Icons.chat_outlined,
                          label: s.whatsapp,
                          value: o.whatsapp,
                          onTap: () => launch(() => openExternal('https://wa.me/${_waNumber(o.whatsapp)}')),
                        ),
                      if (o.email.isNotEmpty)
                        MenuRow(
                          icon: Icons.mail_outline,
                          label: s.emailOffice,
                          value: o.email,
                          onTap: () => launch(() => sendEmail(o.email)),
                        ),
                      if (o.website.isNotEmpty)
                        MenuRow(
                          icon: Icons.language,
                          label: s.website,
                          value: _siteHost(o.website),
                          onTap: () => launch(() => openExternal(_webUrl(o.website))),
                        ),
                    ],
                  ),
                ],
              );
            },
          ),
          const SizedBox(height: Space.x3),
          Panel(
            color: AppColors.raised,
            borderColor: AppColors.raised,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(s.developedBy, style: theme.titleSmall),
                const SizedBox(height: Space.xs),
                Text(s.projectNote, style: theme.bodySmall?.copyWith(color: AppColors.text2)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
