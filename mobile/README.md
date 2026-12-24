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

Sans `env.json`, l'app démarre sans Supabase et dit que la connexion est impossible.

Sur un téléphone Android branché en USB (options pour les développeurs, débogage USB activé), `flutter run` installe l'app et la relance à chaque modification.

Sans rien installer sur le PC : l'APK `eclo-android` de la dernière CI de `main` (GitHub, Actions, en bas de la page du build) s'installe sur le téléphone. Il parle à la vraie base, grâce aux variables `SUPABASE_URL` et `SUPABASE_ANON_KEY` du dépôt GitHub. Sa clé de signature change à chaque build : désinstaller l'ancien avant d'installer le nouveau.

## Connexion avec Google (ADR 0035)

À régler une fois, dans les consoles, jamais dans le dépôt :

1. Sur [Google Cloud](https://console.cloud.google.com), créer un projet « Éclo », puis l'écran de consentement OAuth : application externe, nom « Éclo », portées `openid`, `email` et `profile`. Tant qu'elle est « en test », seuls les comptes ajoutés comme testeurs peuvent se connecter.
2. Créer un identifiant client OAuth de type **Application Web** : son ID et son secret vont dans Supabase.
3. Créer un identifiant client OAuth de type **Android** : nom de package `io.github.mfonao.eclo`, et l'empreinte SHA-1 de la clé qui signe l'app. Pour la clé de débogage du PC :

   ```powershell
   & "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -list -v -keystore "$env:USERPROFILE\.android\debug.keystore" -alias androiddebugkey -storepass android -keypass android
   ```

   L'APK de la CI est signé par une autre clé, qui change à chaque build : la connexion Google se teste avec `flutter run`, ou avec l'app du test fermé de Google Play.
4. Dans Supabase, Authentication, Sign In / Providers, **Google** : l'activer, avec l'ID et le secret du client Web. Pour lier Google à un compte existant (réglages de l'app), activer aussi **Allow manual linking**, dans la même page.
5. Dans `env.json`, `GOOGLE_WEB_CLIENT_ID` reçoit l'ID du client Web. `GOOGLE_IOS_CLIENT_ID` reçoit celui d'un client **iOS** (bundle ID `io.github.mfonao.eclo`), à ajouter aussi aux « Client IDs » de Google dans Supabase. Sans lui, l'iPhone ne propose pas Google.
6. Pour l'iPhone, la compilation a aussi besoin de l'ID iOS à l'envers (« iOS URL scheme » dans Google Cloud), dans la variable d'environnement `FLUTTER_XCODE_GOOGLE_REVERSED_CLIENT_ID`.

Sans `GOOGLE_WEB_CLIENT_ID`, le bouton Google n'apparaît pas.

## Connexion avec Apple (ADR 0038)

Demande le compte développeur Apple. À régler une fois, jamais dans le dépôt :

1. Sur [developer.apple.com](https://developer.apple.com/account), Identifiers : créer l'App ID `io.github.mfonao.eclo` avec **Sign in with Apple**.
2. Keys : créer une clé avec **Sign in with Apple** pour cet App ID. Garder le fichier `.p8` (téléchargeable une seule fois), son Key ID et le Team ID.
3. Dans Supabase, Authentication, Sign In / Providers, **Apple** : l'activer, avec `io.github.mfonao.eclo` dans « Client IDs ». La clé secrète ne sert qu'aux connexions web : la laisser vide.
4. Écrire les secrets de la fonction dans un fichier **hors du dépôt**, puis les envoyer et déployer la fonction depuis la racine du dépôt :

   ```
   APPLE_CLIENT_ID=io.github.mfonao.eclo
   APPLE_TEAM_ID=…
   APPLE_KEY_ID=…
   APPLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n…\n-----END PRIVATE KEY-----"
   ```

   ```powershell
   npx supabase secrets set --env-file C:\chemin\hors\depot\apple.env
   npx supabase functions deploy revoke-apple
   ```

Un parent déjà inscrit par e-mail lie d'abord Apple dans les réglages ; ensuite seulement, il se connecte avec.

## Vérifier

```bash
dart format lib test tool             # largeur 100, voir analysis_options.yaml
flutter analyze --fatal-infos
flutter test --coverage
dart run tool/check_coverage.dart     # 100 % des lignes de lib/domain
node ../scripts/game-json.mjs --check # game.dart dit la même chose que game.ts
```

Après un changement de `src/config/game.ts` : changer `lib/config/game.dart` de la même façon, puis `node ../scripts/game-json.mjs`.

## Icône et écran de lancement (ADR 0037)

Après un changement de l'œuf :

```bash
node ../scripts/native-icons.mjs
dart run flutter_launcher_icons
```

L'œuf de l'écran de lancement d'Android est à part : `android/app/src/main/res/drawable/launch_egg.xml`.

## Publier (ADR 0039)

Fiches, clés et marche à suivre : [`docs/stores.md`](../docs/stores.md). Le workflow `release.yml` signe l'app pour les deux stores.

## Structure

```
lib/domain/      # règles du jeu en Dart pur, testées à 100 %
lib/data/        # seul accès à Supabase
lib/features/    # écrans, par fonctionnalité
lib/components/  # créature, boutons, feuilles, marque
lib/config/      # game.dart (miroir de game.ts), theme.dart (miroir de theme.ts)
test/            # tests unitaires et de widgets ; architecture_test.dart vérifie les couches
```
