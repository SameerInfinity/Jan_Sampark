import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../api/paged.dart';
import '../l10n/strings.dart';
import '../theme/tokens.dart';
import 'states.dart';

/// Lets a screen reload a [PagedList] after an action.
class PagedListController {
  _PagedListState<dynamic>? _state;

  Future<void> refresh() async {
    final state = _state;
    if (state != null) await state._reload();
  }
}

/// An infinite list over a paged endpoint, with pull to refresh, loading,
/// error and empty states.
class PagedList<T> extends StatefulWidget {
  const PagedList({
    super.key,
    required this.fetch,
    required this.itemBuilder,
    this.controller,
    this.header,
    this.emptyBuilder,
    this.padding = const EdgeInsets.fromLTRB(Space.page, Space.sm, Space.page, Space.x5),
    this.gap = Space.sm,
  });

  final Future<Paged<T>> Function(int page) fetch;
  final Widget Function(BuildContext context, T item) itemBuilder;
  final PagedListController? controller;
  final Widget? header;
  final WidgetBuilder? emptyBuilder;
  final EdgeInsetsGeometry padding;
  final double gap;

  @override
  State<PagedList<T>> createState() => _PagedListState<T>();
}

class _PagedListState<T> extends State<PagedList<T>> {
  final List<T> _items = <T>[];
  int _page = 0;
  bool _hasMore = false;
  bool _loading = false;
  bool _loaded = false;
  Object? _error;
  Object? _moreError;
  int _generation = 0;

  @override
  void initState() {
    super.initState();
    widget.controller?._state = this;
    _loading = true;
    unawaited(_fetchFirst());
  }

  @override
  void didUpdateWidget(covariant PagedList<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.controller != widget.controller) {
      if (oldWidget.controller?._state == this) oldWidget.controller?._state = null;
      widget.controller?._state = this;
    }
  }

  @override
  void dispose() {
    if (widget.controller?._state == this) widget.controller?._state = null;
    super.dispose();
  }

  Future<void> _reload() async {
    if (!mounted) return;
    setState(() {
      _loading = true;
      _error = null;
      _moreError = null;
    });
    await _fetchFirst();
  }

  Future<void> _fetchFirst() async {
    final generation = ++_generation;
    try {
      final first = await widget.fetch(1);
      if (!mounted || generation != _generation) return;
      setState(() {
        _items
          ..clear()
          ..addAll(first.items);
        _page = 1;
        _hasMore = first.hasMore && first.items.isNotEmpty;
        _loading = false;
        _loaded = true;
        _error = null;
      });
    } catch (e) {
      if (!mounted || generation != _generation) return;
      setState(() {
        _loading = false;
        _error = e;
      });
      // Items already on screen stay; say why they did not update.
      if (_loaded) {
        ScaffoldMessenger.maybeOf(context)
          ?..hideCurrentSnackBar()
          ..showSnackBar(SnackBar(content: Text(S.of(context).errorText(e))));
      }
    }
  }

  Future<void> _loadMore() async {
    // Also runs from a microtask scheduled by a scroll notification, which can
    // land after this list was replaced (new key) and disposed.
    if (!mounted || _loading || !_hasMore || _moreError != null) return;
    final generation = _generation;
    setState(() => _loading = true);
    try {
      final next = await widget.fetch(_page + 1);
      if (!mounted || generation != _generation) return;
      setState(() {
        _items.addAll(next.items);
        _page += 1;
        _hasMore = next.hasMore && next.items.isNotEmpty;
        _loading = false;
      });
    } catch (e) {
      if (!mounted || generation != _generation) return;
      setState(() {
        _loading = false;
        _moreError = e;
      });
    }
  }

  bool _onScroll(ScrollNotification notification) {
    if (notification.metrics.extentAfter < 320 && _hasMore && !_loading && _moreError == null) {
      // Scheduled, because scroll notifications can arrive during layout.
      Future<void>.microtask(_loadMore);
    }
    return false;
  }

  Widget _footer(S s) {
    if (_loading) return const LoadingView(padding: EdgeInsets.all(Space.lg));
    final moreError = _moreError;
    if (moreError != null) {
      return ErrorView(
        error: moreError,
        compact: true,
        onRetry: () {
          setState(() => _moreError = null);
          unawaited(_loadMore());
        },
      );
    }
    if (_hasMore) {
      return Center(child: TextButton(onPressed: _loadMore, child: Text(s.loadMore)));
    }
    return const SizedBox(height: Space.sm);
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    if (!_loaded) {
      final error = _error;
      if (error != null) return ErrorView(error: error, onRetry: _reload);
      return const LoadingView();
    }

    final header = widget.header;
    final bodyCount = _items.isEmpty ? 1 : _items.length;
    final count = (header != null ? 1 : 0) + bodyCount + 1;

    return RefreshIndicator(
      onRefresh: _reload,
      color: AppColors.accent,
      backgroundColor: AppColors.surface,
      child: NotificationListener<ScrollNotification>(
        onNotification: _onScroll,
        child: ListView.builder(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: widget.padding,
          itemCount: count,
          itemBuilder: (context, index) {
            var i = index;
            if (header != null) {
              if (i == 0) return header;
              i -= 1;
            }
            if (_items.isEmpty) {
              if (i == 0) {
                final empty = widget.emptyBuilder;
                return empty == null ? EmptyView(title: s.nothingHereYet) : empty(context);
              }
              return _footer(s);
            }
            if (i < _items.length) {
              return Padding(
                padding: EdgeInsets.only(bottom: widget.gap),
                child: widget.itemBuilder(context, _items[i]),
              );
            }
            return _footer(s);
          },
        ),
      ),
    );
  }
}
