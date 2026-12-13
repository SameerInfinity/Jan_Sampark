import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/validators.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/buttons.dart';
import '../../../core/widgets/form_fields.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/states.dart';
import '../data/complaints_api.dart';

/// Find a complaint by its docket number.
class TrackScreen extends ConsumerStatefulWidget {
  const TrackScreen({super.key});

  @override
  ConsumerState<TrackScreen> createState() => _TrackScreenState();
}

class _TrackScreenState extends ConsumerState<TrackScreen> {
  final _docket = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _docket.dispose();
    super.dispose();
  }

  Future<void> _track() async {
    final s = S.of(context);
    final value = _docket.text.trim().toUpperCase();
    if (!Valid.docket(value)) {
      setState(() => _error = s.errDocketFormat);
      return;
    }
    FocusScope.of(context).unfocus();
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final complaint = await ref.read(complaintsApiProvider).detail(value);
      if (!mounted) return;
      context.push('/complaints/${complaint.id}');
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _error = e.status == 404 ? s.errDocketNotFound : s.errorText(e));
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = s.errorText(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final error = _error;
    return Scaffold(
      appBar: buildAppBar(context, title: s.trackComplaint, bordered: true),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(Space.page, Space.xl, Space.page, Space.x5),
          children: [
            Text(s.trackIntro, style: theme.bodyMedium?.copyWith(color: AppColors.text2)),
            const SizedBox(height: Space.xxl),
            LabeledField(
              label: s.docketNumber,
              child: TextField(
                controller: _docket,
                textCapitalization: TextCapitalization.characters,
                textInputAction: TextInputAction.search,
                autocorrect: false,
                enableSuggestions: false,
                inputFormatters: [
                  FilteringTextInputFormatter.allow(RegExp(r'[A-Za-z0-9\-]')),
                  LengthLimitingTextInputFormatter(20),
                ],
                style: AppType.mono(size: 18, color: AppColors.text),
                onSubmitted: (_) => _track(),
                decoration: fieldDecoration(context, hint: 'GRV-2026-000421'),
              ),
            ),
            if (error != null) InlineError(error),
            const SizedBox(height: Space.xl),
            BusyButton(label: s.track, icon: Icons.search, busy: _busy, onPressed: _track),
            const SizedBox(height: Space.xxl),
            NoteBox(child: Text(s.trackOwnOnly)),
          ],
        ),
      ),
    );
  }
}
