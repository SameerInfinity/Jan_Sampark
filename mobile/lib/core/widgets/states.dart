import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../l10n/strings.dart';
import '../theme/tokens.dart';

class LoadingView extends StatelessWidget {
  const LoadingView({super.key, this.padding = const EdgeInsets.all(Space.x3)});

  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: padding,
        child: const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2)),
      ),
    );
  }
}

/// Error with a plain explanation and a retry action.
class ErrorView extends StatelessWidget {
  const ErrorView({super.key, required this.error, this.onRetry, this.compact = false});

  final Object error;
  final VoidCallback? onRetry;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final message = s.errorText(error);
    final content = Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        const Icon(Icons.cloud_off_outlined, size: 20, color: AppColors.text3),
        const SizedBox(height: Space.md),
        Text(message, style: theme.bodyMedium?.copyWith(color: AppColors.text2), textAlign: TextAlign.center),
        if (onRetry != null) ...[
          const SizedBox(height: Space.lg),
          OutlinedButton(onPressed: onRetry, child: Text(s.retry)),
        ],
      ],
    );
    if (compact) return Padding(padding: const EdgeInsets.symmetric(vertical: Space.xxl), child: content);
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(Space.x3),
        child: content,
      ),
    );
  }
}

/// Nothing to show yet, said plainly, with an optional next step.
class EmptyView extends StatelessWidget {
  const EmptyView({
    super.key,
    required this.title,
    this.message,
    this.icon = Icons.inbox_outlined,
    this.actionLabel,
    this.onAction,
  });

  final String title;
  final String? message;
  final IconData icon;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    final label = actionLabel;
    final detail = message;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: Space.xxl, vertical: Space.x4),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 20, color: AppColors.text3),
          const SizedBox(height: Space.md),
          Text(title, style: theme.titleSmall, textAlign: TextAlign.center),
          if (detail != null) ...[
            const SizedBox(height: Space.xs),
            Text(detail, style: theme.bodySmall, textAlign: TextAlign.center),
          ],
          if (label != null && onAction != null) ...[
            const SizedBox(height: Space.lg),
            OutlinedButton(onPressed: onAction, child: Text(label)),
          ],
        ],
      ),
    );
  }
}

/// Renders an [AsyncValue] with the shared loading and error states.
class AsyncBody<T> extends StatelessWidget {
  const AsyncBody({super.key, required this.value, required this.builder, this.onRetry});

  final AsyncValue<T> value;
  final Widget Function(T data) builder;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    return value.when(
      // Keep showing the data while a changed dependency reloads it.
      skipLoadingOnReload: true,
      data: builder,
      loading: () => const LoadingView(),
      error: (error, _) => ErrorView(error: error, onRetry: onRetry),
    );
  }
}

/// A one-line error under a form or button.
class InlineError extends StatelessWidget {
  const InlineError(this.message, {super.key});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: Space.sm),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Padding(
            padding: EdgeInsets.only(top: 1),
            child: Icon(Icons.error_outline, size: 18, color: AppColors.danger),
          ),
          const SizedBox(width: Space.sm),
          Expanded(
            child: Text(
              message,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(color: AppColors.danger),
            ),
          ),
        ],
      ),
    );
  }
}
