import 'package:material_ui/material_ui.dart';

/// Complaint categories carry lucide icon names (set by the office in the
/// dashboard). The app maps them to Material outlined icons.
IconData categoryIcon(String? lucideName) {
  switch (lucideName) {
    case 'construction':
    case 'hard-hat':
    case 'traffic-cone':
      return Icons.construction;
    case 'droplets':
    case 'droplet':
      return Icons.water_drop_outlined;
    case 'zap':
    case 'lightbulb':
      return Icons.lightbulb_outline;
    case 'trash-2':
    case 'trash':
      return Icons.delete_outline;
    case 'waves':
      return Icons.waves;
    case 'stethoscope':
    case 'hospital':
    case 'heart-pulse':
      return Icons.local_hospital_outlined;
    case 'graduation-cap':
    case 'school':
      return Icons.school_outlined;
    case 'file-text':
    case 'file':
      return Icons.description_outlined;
    case 'landmark':
      return Icons.account_balance_outlined;
    case 'bus':
      return Icons.directions_bus_outlined;
    case 'tree-pine':
    case 'trees':
      return Icons.park_outlined;
    case 'shield':
      return Icons.shield_outlined;
    case 'home':
      return Icons.home_outlined;
    case 'circle-help':
    case 'help-circle':
      return Icons.help_outline;
    default:
      return Icons.feedback_outlined;
  }
}
