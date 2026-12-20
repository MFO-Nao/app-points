# Éclo, l'application native

L'application Flutter d'Éclo, pour l'App Store et Google Play (ADR 0034). Elle partage la base Supabase de l'app web (`../supabase/`).

## Installer les outils (Windows)

1. Le SDK Flutter, version fixée dans `.github/workflows/ci.yml` (`FLUTTER_VERSION`), avec son dossier `bin` dans le `PATH`.
2. Android Studio, qui installe le SDK Android et l'émulateur. Ensuite : `flutter doctor --android-licenses`.
3. `flutter doctor` doit être vert pour Flutter et la chaîne Android.

Sans Mac, l'app iOS se construit dans la CI, sur macOS ; elle s'installera sur iPhone par TestFlight.

## Lancer

```bash
cd mobile
cp env.example.json env.json   # URL et clé anon de Supabase, jamais commité
flutter run --dart-define-from-file=env.json
```

Sans `env.json`, l'app démarre sans Supabase.

## Vérifier

```bash
dart format lib test tool             # largeur 100, voir analysis_options.yaml
flutter analyze --fatal-infos
flutter test --coverage
dart run tool/check_coverage.dart     # 100 % des lignes de lib/domain
node ../scripts/game-json.mjs --check # game.dart dit la même chose que game.ts
```

Après un changement de `src/config/game.ts` : changer `lib/config/game.dart` de la même façon, puis `node ../scripts/game-json.mjs`.

## Structure

```
lib/domain/      # règles du jeu en Dart pur, testées à 100 %
lib/data/        # seul accès à Supabase
lib/features/    # écrans, par fonctionnalité
lib/components/  # créature, boutons, feuilles, marque
lib/config/      # game.dart (miroir de game.ts), theme.dart (miroir de theme.ts)
test/            # tests unitaires et de widgets ; architecture_test.dart vérifie les couches
```
