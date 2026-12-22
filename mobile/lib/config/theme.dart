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

/// The colours of a screen's text, cards and errors: by day, or by night on the screen of a
/// creature asleep (ADR 0028), the text and the errors light on a night blue (contrast AA).
class EcloTones extends ThemeExtension<EcloTones> {
  const EcloTones({
    required this.background,
    required this.foreground,
    required this.danger,
    required this.surface,
  });

  final Color background;
  final Color foreground;
  final Color danger;

  /// Cards and round buttons laid on the background.
  final Color surface;

  static const day = EcloTones(
    background: EcloColors.background,
    foreground: EcloColors.foreground,
    danger: EcloColors.danger,
    surface: EcloColors.surface,
  );

  static const night = EcloTones(
    background: Color(0xFF1E2340),
    foreground: Color(0xFFEEF0FF),
    danger: Color(0xFFFFB4A0),
    surface: Color(0xFF2C3360),
  );

  /// The tones of [context]'s screen.
  static EcloTones of(BuildContext context) => Theme.of(context).extension<EcloTones>() ?? day;

  @override
  EcloTones copyWith({Color? background, Color? foreground, Color? danger, Color? surface}) =>
      EcloTones(
        background: background ?? this.background,
        foreground: foreground ?? this.foreground,
        danger: danger ?? this.danger,
        surface: surface ?? this.surface,
      );

  @override
  EcloTones lerp(EcloTones? other, double t) => other == null
      ? this
      : EcloTones(
          background: Color.lerp(background, other.background, t)!,
          foreground: Color.lerp(foreground, other.foreground, t)!,
          danger: Color.lerp(danger, other.danger, t)!,
          surface: Color.lerp(surface, other.surface, t)!,
        );
}

/// The app's look: flat colors on the cream background, round shapes, no shadows.
ThemeData ecloTheme({EcloTones tones = EcloTones.day}) {
  final scheme = ColorScheme.fromSeed(
    seedColor: EcloColors.egg,
    brightness: identical(tones, EcloTones.night) ? Brightness.dark : Brightness.light,
    surface: tones.background,
    onSurface: tones.foreground,
    error: tones.danger,
  );
  return ThemeData(
    colorScheme: scheme,
    scaffoldBackgroundColor: tones.background,
    textTheme: Typography.blackMountainView.apply(
      bodyColor: tones.foreground,
      displayColor: tones.foreground,
    ),
    extensions: [tones],
  );
}
