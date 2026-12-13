import 'package:material_ui/material_ui.dart';

import '../l10n/strings.dart';
import '../theme/tokens.dart';

/// Full-screen, zoomable photo.
Future<void> showImageViewer(BuildContext context, String url) {
  return Navigator.of(context).push<void>(
    PageRouteBuilder<void>(
      opaque: false,
      barrierColor: const Color(0xF0000000),
      transitionDuration: Motion.medium,
      reverseTransitionDuration: Motion.fast,
      pageBuilder: (context, animation, secondaryAnimation) => _ImageViewer(url: url),
      transitionsBuilder: (context, animation, secondaryAnimation, child) =>
          FadeTransition(opacity: animation.drive(CurveTween(curve: Motion.ease)), child: child),
    ),
  );
}

class _ImageViewer extends StatelessWidget {
  const _ImageViewer({required this.url});

  final String url;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    return Scaffold(
      backgroundColor: const Color(0x00000000),
      body: Stack(
        children: [
          Positioned.fill(
            child: InteractiveViewer(
              maxScale: 4,
              child: Center(
                child: Image.network(
                  url,
                  fit: BoxFit.contain,
                  loadingBuilder: (context, child, progress) => progress == null
                      ? child
                      : const SizedBox(
                          width: 24,
                          height: 24,
                          child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.white),
                        ),
                  errorBuilder: (context, error, stack) => Text(
                    s.photoUnavailable,
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: AppColors.white),
                  ),
                ),
              ),
            ),
          ),
          SafeArea(
            child: Align(
              alignment: Alignment.topRight,
              child: Padding(
                padding: const EdgeInsets.all(Space.sm),
                child: IconButton(
                  tooltip: s.close,
                  onPressed: () => Navigator.of(context).pop(),
                  icon: const Icon(Icons.close, color: AppColors.white),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
