# 0034 · Une application native en Flutter pour les stores

- Statut : acceptée
- Date : 2026-12-20

## Contexte

Éclo doit paraître sur l'App Store et sur Google Play. Emballer la PWA dans une coque native (Capacitor, ou Trusted Web Activity sur Android) demanderait peu de travail. En revanche, Apple refuse souvent les « sites emballés » (règle 4.2), et le projet a un second but : apprendre à construire une application Flutter. L'application est donc réécrite en Flutter, sans nouvelle fonctionnalité pendant la refonte (itérations 18 à 28 du backlog).

## Décision

- **Une application Flutter dans ce dépôt, dans `mobile/`.** Elle partage `supabase/` avec l'app web : base, règles RLS, migrations et tests PGlite. Elle ne parle qu'à Supabase, comme l'app web (paquet `supabase_flutter`).
- **L'app web reste en production, gelée** : seulement des corrections. Les deux apps utilisent la même base en même temps : une migration doit rester compatible avec les deux tant que l'app web vit.
- **Mêmes règles du jeu, mêmes valeurs.** Les fonctions de `src/domain` sont traduites en Dart avec leurs tests, au fil des briques qui en ont besoin. Les valeurs de jeu vivent dans `mobile/lib/config/game.dart`, miroir de `src/config/game.ts`, et un test vérifie que les deux disent la même chose. L'équivalent de `check:config` relance les tests avec d'autres valeurs.
- **Trois couches, comme l'app web** : `lib/domain/` (Dart pur, sans Flutter ni Supabase, couverture 100 %), `lib/data/` (seul accès à Supabase, données validées à la frontière, résultats typés plutôt qu'exceptions, comme l'ADR 0024), `lib/features/` et `lib/components/` pour l'interface. Un test d'architecture (`mobile/test/architecture_test.dart`) vérifie les frontières.
- **Gestion d'état avec Riverpod**, le choix le plus répandu, testable sans interface.
- **Requêtes bornées, comme sur le web (ADR 0006)** : une requête abandonne après 15 s, sans nouvel essai silencieux (PostgREST en ferait quatre, soit une minute d'attente). L'app dit « Pas de connexion » et le parent touche « Réessayer ».
- **Disposition de l'écran de la créature reprise de l'ADR 0033** dès le départ : scène, « Maintenant », barre fixe et « ＋ ».
- **La créature est redessinée en Flutter** (`CustomPainter` et animations Flutter), après un atelier de design mené ensemble (US-54). Ses règles restent : trois espèces, cinq stades, une palette par enfant, l'espèce cachée avant l'éclosion.
- **Tests** : tests unitaires pour le domaine, tests de widgets pour les écrans, `integration_test` sur un émulateur Android pour les parcours (à la place de Playwright). Les appels à Supabase sont simulés, comme dans les e2e web.
- **CI GitHub Actions** : analyse, format, tests, build Android, et build iOS sur une machine macOS (gratuite pour un dépôt public). Le développement se fait sous Windows, sur l'émulateur ou un téléphone Android.
- **Chaque brique se teste ensemble sur téléphone** avant la suivante, en plus de `qa-us`.

## Conséquences

- Les comptes développeur sont payants : Google Play 25 $ une fois, Apple 99 $ par an, en dérogation au budget de 0 €. Ils attendent le moment où ils servent : la piste de test fermée de Google Play (à lancer quelques semaines avant la fin : les nouveaux comptes personnels doivent faire tester l'app avant de la publier), TestFlight et « Se connecter avec Apple » côté iPhone.
- Sans Mac, l'app iOS ne s'installe sur un iPhone que par TestFlight, donc avec le compte Apple payant.
- Les mises à jour de l'app native passent par la revue des stores.
- Les e2e web et `check:config` continuent de protéger l'app web tant qu'elle reste en production. Quand l'app native la remplacera, une décision dira quoi faire de l'app web.
- Nouvelles dépendances, côté Flutter : `supabase_flutter`, `flutter_riverpod` et, au fil des briques, celles de la connexion Apple et Google (ADR 0035). Chacune est justifiée dans sa story.
