import 'package:material_ui/material_ui.dart';

import '../theme/tokens.dart';

/// The six steps of the shared status palette.
enum Tone { submitted, review, assigned, progress, resolved, closed }

extension ToneColor on Tone {
  Color get color => switch (this) {
        Tone.submitted => StatusColors.submitted,
        Tone.review => StatusColors.review,
        Tone.assigned => StatusColors.assigned,
        Tone.progress => StatusColors.progress,
        Tone.resolved => StatusColors.resolved,
        Tone.closed => StatusColors.closed,
      };
}

Tone complaintTone(String status) => switch (status) {
      'SUBMITTED' => Tone.submitted,
      'UNDER_REVIEW' => Tone.review,
      'ASSIGNED' => Tone.assigned,
      'IN_PROGRESS' => Tone.progress,
      'RESOLVED' => Tone.resolved,
      _ => Tone.closed,
    };

Tone applicationTone(String status) => switch (status) {
      'APPLIED' => Tone.submitted,
      'UNDER_REVIEW' => Tone.review,
      'SHORTLISTED' => Tone.assigned,
      'SELECTED' => Tone.progress,
      'COMPLETED' => Tone.resolved,
      _ => Tone.closed,
    };

Tone placementTone(String status) => switch (status) {
      'OFFERED' => Tone.review,
      'CONFIRMED' => Tone.assigned,
      'ONGOING' => Tone.progress,
      'COMPLETED' => Tone.resolved,
      _ => Tone.closed,
    };

Tone appointmentTone(String status) => switch (status) {
      'REQUESTED' => Tone.submitted,
      'RESCHEDULED' => Tone.review,
      'CONFIRMED' => Tone.assigned,
      'COMPLETED' => Tone.resolved,
      _ => Tone.closed,
    };

Tone registrationTone(String status) => switch (status) {
      'REGISTERED' => Tone.assigned,
      'ATTENDED' => Tone.resolved,
      _ => Tone.closed,
    };

class StatusDot extends StatelessWidget {
  const StatusDot({super.key, required this.tone, this.size = 8});

  final Tone tone;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(color: tone.color, shape: BoxShape.circle),
    );
  }
}

/// A status dot followed by its label, in secondary text.
class StatusLabel extends StatelessWidget {
  const StatusLabel({super.key, required this.tone, required this.label, this.strong = false});

  final Tone tone;
  final String label;

  /// Primary text colour, for headers.
  final bool strong;

  @override
  Widget build(BuildContext context) {
    final style = Theme.of(context).textTheme.labelMedium?.copyWith(
          color: strong ? AppColors.text : AppColors.text2,
        );
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        StatusDot(tone: tone),
        const SizedBox(width: Space.sm),
        Flexible(child: Text(label, style: style, overflow: TextOverflow.ellipsis)),
      ],
    );
  }
}
