import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/widgets/form_fields.dart';
import '../../../core/widgets/states.dart';
import '../data/public_api.dart';

/// Opens a searchable list of villages and wards. Returns the choice, or
/// null when dismissed.
Future<Locality?> showLocalityPicker(BuildContext context, {String? selectedId}) {
  return showModalBottomSheet<Locality>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (context) => _LocalitySheet(selectedId: selectedId),
  );
}

class _LocalitySheet extends ConsumerStatefulWidget {
  const _LocalitySheet({this.selectedId});

  final String? selectedId;

  @override
  ConsumerState<_LocalitySheet> createState() => _LocalitySheetState();
}

class _LocalitySheetState extends ConsumerState<_LocalitySheet> {
  final _search = TextEditingController();
  String _query = '';

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  bool _matches(Locality l) {
    if (_query.isEmpty) return true;
    final q = _query.toLowerCase();
    return l.name.toLowerCase().contains(q) || l.nameEn.toLowerCase().contains(q) || l.code.toLowerCase() == q;
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final localities = ref.watch(localitiesProvider);
    final height = MediaQuery.of(context).size.height * 0.8;

    return SizedBox(
      height: height,
      child: Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(Space.page, 0, Space.page, Space.md),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(s.chooseLocality, style: theme.titleMedium),
                  const SizedBox(height: Space.md),
                  TextField(
                    controller: _search,
                    onChanged: (v) => setState(() => _query = v.trim()),
                    textInputAction: TextInputAction.search,
                    decoration: fieldDecoration(
                      context,
                      hint: s.search,
                      prefixIcon: const Icon(Icons.search, size: 20, color: AppColors.text3),
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: AsyncBody<List<Locality>>(
                value: localities,
                onRetry: () => ref.invalidate(localitiesProvider),
                builder: (all) {
                  final villages = all.where((l) => !l.isWard && _matches(l)).toList();
                  final wards = all.where((l) => l.isWard && _matches(l)).toList();
                  if (villages.isEmpty && wards.isEmpty) {
                    return EmptyView(title: s.noMatches, icon: Icons.search_off);
                  }
                  return ListView(
                    padding: const EdgeInsets.only(bottom: Space.x3),
                    children: [
                      if (villages.isNotEmpty) _GroupLabel(s.villages),
                      for (final l in villages) _LocalityTile(locality: l, selected: l.id == widget.selectedId),
                      if (wards.isNotEmpty) _GroupLabel(s.wards),
                      for (final l in wards) _LocalityTile(locality: l, selected: l.id == widget.selectedId),
                    ],
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _GroupLabel extends StatelessWidget {
  const _GroupLabel(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(Space.page, Space.lg, Space.page, Space.xs),
      child: Text(text, style: Theme.of(context).textTheme.labelMedium),
    );
  }
}

class _LocalityTile extends StatelessWidget {
  const _LocalityTile({required this.locality, required this.selected});

  final Locality locality;
  final bool selected;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    final showEnglish = locality.nameEn != locality.name;
    return InkWell(
      onTap: () => Navigator.of(context).pop(locality),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: kTouch + 4),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: Space.page, vertical: Space.sm),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(locality.name, style: theme.bodyLarge),
                    if (showEnglish) Text(locality.nameEn, style: theme.bodySmall?.copyWith(color: AppColors.text3)),
                  ],
                ),
              ),
              if (selected) const Icon(Icons.check, size: 20, color: AppColors.accent),
            ],
          ),
        ),
      ),
    );
  }
}
