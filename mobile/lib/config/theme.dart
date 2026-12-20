import 'package:material_ui/material_ui.dart';

// App identity and interface colours, the mirror of src/config/theme.ts (not game values: the
// creature palettes belong in game.dart).

const appName = 'Éclo';
const appDescription = 'Fais grandir ta créature grâce à tes bons comportements.';

abstract final class EcloColors {
  static const background = Color(0xFFFFF8F0);
  static const foreground = Color(0xFF3D3A4B);
  static const danger = Color(0xFF993C1D);
  static const surface = Color(0xFFFFFFFF);
  static const star = Color(0xFFFAC775);
  static const egg = Color(0xFF5DCAA5);
  static const eggSpot = Color(0xFF0F6E56);
  static const eggShine = Color(0xFFE1F5EE);

  /// Behind a creature shown on its own, so its white sticker outline shows (native app only).
  static const creatureBackdrop = Color(0xFFF3EBE0);
}

/// The app's look: flat colors on the cream background, round shapes, no shadows.
ThemeData ecloTheme() {
  final scheme = ColorScheme.fromSeed(
    seedColor: EcloColors.egg,
    surface: EcloColors.background,
    onSurface: EcloColors.foreground,
    error: EcloColors.danger,
  );
  return ThemeData(
    colorScheme: scheme,
    scaffoldBackgroundColor: EcloColors.background,
    textTheme: Typography.blackMountainView.apply(
      bodyColor: EcloColors.foreground,
      displayColor: EcloColors.foreground,
    ),
  );
}
