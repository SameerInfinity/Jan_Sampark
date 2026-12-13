import 'dart:convert';
import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/account_api.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/json.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/buttons.dart';
import '../../../core/widgets/dialogs.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/states.dart';

final _exportProvider = FutureProvider.autoDispose<Json>((ref) => ref.watch(meApiProvider).export());

/// Right to access under the DPDP Act: everything the platform holds about
/// the user, as JSON.
class DataExportScreen extends ConsumerWidget {
  const DataExportScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    return Scaffold(
      appBar: buildAppBar(context, title: s.downloadMyData, bordered: true),
      body: AsyncBody<Json>(
        value: ref.watch(_exportProvider),
        onRetry: () => ref.invalidate(_exportProvider),
        builder: (json) => _Body(export: json),
      ),
    );
  }
}

class _Body extends StatefulWidget {
  const _Body({required this.export});

  final Json export;

  @override
  State<_Body> createState() => _BodyState();
}

class _BodyState extends State<_Body> {
  late final String _pretty = const JsonEncoder.withIndent('  ').convert(widget.export);
  bool _showRaw = false;

  String get _fileName => 'jan-sampark-my-data-${isoDay(DateTime.now())}.json';

  Future<void> _copy() async {
    final s = S.of(context);
    await Clipboard.setData(ClipboardData(text: _pretty));
    if (mounted) showSnack(context, s.dataCopied);
  }

  /// file_picker's saveFile takes the bytes on Android and iOS in recent
  /// versions. Called dynamically so the app still builds if the signature
  /// differs in the resolved version; copying always works as a fallback.
  Future<void> _save() async {
    final s = S.of(context);
    try {
      final bytes = Uint8List.fromList(utf8.encode(_pretty));
      final dynamic picker = FilePicker.platform;
      final Object? path = await picker.saveFile(
        dialogTitle: s.downloadMyData,
        fileName: _fileName,
        bytes: bytes,
      );
      if (!mounted) return;
      if (path != null) showSnack(context, s.dataSaved);
    } catch (e) {
      debugPrint('Save failed: $e');
      if (mounted) showSnack(context, s.couldNotSave);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final data = asJson(widget.export['data']);
    int count(String key) => asJsonList(data[key]).length;
    final rows = <(String, int)>[
      (s.complaints, count('complaints')),
      (s.appointments, count('appointments')),
      (s.eventRegistrationsLabel, count('eventRegistrations')),
      (s.applications, count('applications')),
      (s.notifications, count('notifications')),
    ];

    return ListView(
      padding: const EdgeInsets.fromLTRB(Space.page, Space.xl, Space.page, Space.x5),
      children: [
        Text(s.exportIntro, style: theme.bodyMedium?.copyWith(color: AppColors.text2)),
        const SizedBox(height: Space.xl),
        Panel(
          child: Column(
            children: [
              _CountRow(label: s.profileDetails, value: s.included),
              for (final r in rows) _CountRow(label: r.$1, value: fmtNumber(r.$2)),
            ],
          ),
        ),
        const SizedBox(height: Space.xl),
        BusyButton(label: s.saveAsFile, icon: Icons.download_outlined, onPressed: _save),
        const SizedBox(height: Space.sm),
        SecondaryButton(label: s.copyAll, icon: Icons.copy_outlined, onPressed: _copy),
        const SizedBox(height: Space.xl),
        TextButton(
          onPressed: () => setState(() => _showRaw = !_showRaw),
          child: Text(_showRaw ? s.hideData : s.showData),
        ),
        if (_showRaw)
          Container(
            padding: const EdgeInsets.all(Space.md),
            decoration: BoxDecoration(color: AppColors.raised, borderRadius: BorderRadius.circular(Radii.control)),
            child: SelectableText(_pretty, style: AppType.mono(size: 11, color: AppColors.text2, lineHeight: 16)),
          ),
      ],
    );
  }
}

class _CountRow extends StatelessWidget {
  const _CountRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: Space.xs + 2),
      child: Row(
        children: [
          Expanded(child: Text(label, style: theme.bodyMedium)),
          Text(value, style: theme.bodyMedium?.copyWith(color: AppColors.text2, fontFeatures: tabular)),
        ],
      ),
    );
  }
}
