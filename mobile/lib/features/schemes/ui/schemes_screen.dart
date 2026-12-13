import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/form_fields.dart';
import '../../../core/widgets/paged_list.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/pills.dart';
import '../../../core/widgets/states.dart';
import '../../public/data/public_api.dart';
import '../data/schemes_api.dart';

/// Government schemes: search, filter by level and category.
class SchemesScreen extends ConsumerStatefulWidget {
  const SchemesScreen({super.key});

  @override
  ConsumerState<SchemesScreen> createState() => _SchemesScreenState();
}

class _SchemesScreenState extends ConsumerState<SchemesScreen> {
  final _search = TextEditingController();
  Timer? _debounce;
  SchemeQuery _query = const SchemeQuery();

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    super.dispose();
  }

  void _onSearch(String value) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () {
      if (!mounted) return;
      setState(() => _query = SchemeQuery(q: value.trim(), category: _query.category, level: _query.level));
    });
  }

  void _setLevel(String? level) =>
      setState(() => _query = SchemeQuery(q: _query.q, category: _query.category, level: level));

  void _setCategory(String? category) =>
      setState(() => _query = SchemeQuery(q: _query.q, category: category, level: _query.level));

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final lang = ref.watch(localeControllerProvider);
    final api = ref.watch(schemesApiProvider);
    final categories = ref.watch(schemeCategoriesProvider).valueOrNull ?? const <SchemeCategoryCount>[];
    final disclaimer = ref.watch(configProvider).valueOrNull?.schemeDisclaimer;
    final query = _query;

    return Scaffold(
      appBar: buildAppBar(context, title: s.schemes),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(Space.page, Space.xs, Space.page, Space.xs),
            child: TextField(
              controller: _search,
              textInputAction: TextInputAction.search,
              // The server rejects a search longer than 100 characters.
              inputFormatters: [LengthLimitingTextInputFormatter(100)],
              onChanged: _onSearch,
              decoration: fieldDecoration(
                context,
                hint: s.searchSchemes,
                prefixIcon: const Icon(Icons.search, size: 20, color: AppColors.text3),
              ),
            ),
          ),
          PillRow(
            children: [
              FilterPill(label: s.allLevels, selected: query.level == null, onTap: () => _setLevel(null)),
              for (final level in const ['CENTRAL', 'STATE', 'LOCAL'])
                FilterPill(label: s.schemeLevel(level), selected: query.level == level, onTap: () => _setLevel(level)),
            ],
          ),
          if (categories.isNotEmpty)
            PillRow(
              children: [
                FilterPill(label: s.allCategories, selected: query.category == null, onTap: () => _setCategory(null)),
                for (final c in categories)
                  FilterPill(
                    label: s.schemeCategory(c.name),
                    selected: query.category == c.name,
                    onTap: () => _setCategory(c.name),
                  ),
              ],
            ),
          const SizedBox(height: Space.xs),
          Expanded(
            child: PagedList<SchemeSummary>(
              key: ValueKey<String>('${query.q}|${query.category}|${query.level}|${lang.code}'),
              fetch: (page) async => (await api.list(query, page: page)).page,
              header: disclaimer == null || disclaimer.isEmpty
                  ? null
                  : Padding(
                      padding: const EdgeInsets.only(bottom: Space.sm),
                      child: NoteBox(child: Text(disclaimer)),
                    ),
              itemBuilder: (context, scheme) => SchemeCard(scheme: scheme),
              emptyBuilder: (context) => EmptyView(
                icon: Icons.search_off,
                title: s.noSchemesFound,
                message: s.noSchemesFoundHint,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class SchemeCard extends StatelessWidget {
  const SchemeCard({super.key, required this.scheme});

  final SchemeSummary scheme;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final department = scheme.department;
    return Panel(
      onTap: () => context.push('/schemes/${scheme.id}'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              LevelTag(level: scheme.level),
              const SizedBox(width: Space.sm),
              Expanded(
                child: Text(
                  s.schemeCategory(scheme.category),
                  style: theme.bodySmall,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
          const SizedBox(height: Space.sm),
          Text(scheme.title, style: theme.titleSmall),
          const SizedBox(height: Space.xs),
          Text(
            scheme.summary,
            style: theme.bodySmall?.copyWith(color: AppColors.text2),
            maxLines: 3,
            overflow: TextOverflow.ellipsis,
          ),
          if (department != null && department.isNotEmpty) ...[
            const SizedBox(height: Space.sm),
            Text(department, style: theme.labelSmall, maxLines: 1, overflow: TextOverflow.ellipsis),
          ],
        ],
      ),
    );
  }
}

/// Central / State / Local, as a small outlined tag.
class LevelTag extends StatelessWidget {
  const LevelTag({super.key, required this.level});

  final String level;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(Radii.tag),
        border: Border.all(color: AppColors.outlineStrong),
      ),
      child: Text(s.schemeLevel(level), style: Theme.of(context).textTheme.labelSmall?.copyWith(color: AppColors.text2)),
    );
  }
}
