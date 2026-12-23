# Décisions d'architecture

Une note courte par décision structurante. Une décision remplacée reste listée, avec ce qui la remplace.

| ADR                                     | Décision                                                                                             |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| [0001](0001-stack.md)                   | Stack (Next.js, Supabase, Vercel), trois couches et frontières vérifiées par ESLint                  |
| [0002](0002-pwa-icons.md)               | PWA : manifeste et icônes générés par code, rien dans `public/`                                      |
| [0003](0003-creature-svg.md)            | Créature en SVG paramétrique, palettes dans `game.ts` (dessin remplacé par 0016 puis 0017)           |
| [0004](0004-creature-animations.md)     | Animations de la créature en CSS, sans Framer Motion                                                 |
| [0005](0005-local-points.md)            | Points dans le téléphone (remplacée par 0009)                                                        |
| [0006](0006-auth-otp.md)                | Connexion par code à 6 chiffres, session côté navigateur, requêtes abandonnées après 15 s            |
| [0007](0007-family.md)                  | Famille : code à 6 caractères, écriture par fonctions SQL, RLS testée sur PGlite                     |
| [0008](0008-children.md)                | Enfants : table par famille, couleur et espèce définitives, carte par enfant sur l'accueil           |
| [0009](0009-point-events.md)            | Points en base : une ligne par don, total calculé par la vue `child_points`                          |
| [0010](0010-realtime-sync.md)           | Synchronisation entre téléphones par Supabase Realtime, puis relecture des totaux                    |
| [0011](0011-history-undo.md)            | Historique par pages, annulation d'un point sous 5 minutes                                           |
| [0012](0012-accessories.md)             | Accessoires dérivés du total, célébrés un par un                                                     |
| [0013](0013-wardrobe.md)                | Garde-robe : un accessoire par poste, le choix enregistré, l'affichage dérivé                        |
| [0014](0014-sounds.md)                  | Sons joués par la Web Audio API, réglage par téléphone                                               |
| [0015](0015-game-tuning.md)             | Toutes les valeurs de jeu dans `game.ts`, prouvé par `check:config`                                  |
| [0016](0016-creature-v2.md)             | Créature V2 (remplacée par 0017, sauf la fissure de l'œuf)                                           |
| [0017](0017-species.md)                 | Trois espèces, gardées secrètes jusqu'à l'éclosion                                                   |
| [0018](0018-free-gifts.md)              | Don libre : nombre de points au curseur et motif écrit par le parent                                 |
| [0019](0019-erase-data.md)              | Remise à zéro et suppression du compte par fonctions SQL, un mot pour confirmer                      |
| [0020](0020-security-headers.md)        | En-têtes de sécurité (CSP…), pas d'`eval`, Dependabot                                                |
| [0021](0021-abuse-limits.md)            | Limites tenues par la base : codes famille, 20 enfants, 1 000 points par don                         |
| [0022](0022-faster-ci.md)               | CI en tâches parallèles, base de test partagée et vidée                                              |
| [0023](0023-stable-e2e.md)              | Tests e2e stables, sur le build de production                                                        |
| [0024](0024-data-results.md)            | Un seul type de résultat (`Result`) dans la couche données                                           |
| [0025](0025-sync-stores.md)             | Synchronisation des enfants et des points hors de React, testée avec une horloge simulée             |
| [0026](0026-check-config-autonomous.md) | `check:config` calcule ses valeurs et remet toujours `game.ts` en place                              |
| [0027](0027-missions.md)                | Missions : fin fixée par la base, état dérivé de l'heure, jamais de points retirés                   |
| [0028](0028-care.md)                    | Soins : repas et cacas dérivés de l'heure, sommeil partagé, aucun point en jeu                       |
| [0029](0029-gift-gauge.md)              | Des cadeaux sur la jauge : les accessoires du stade en paquets, la jauge de l'adulte vers le dernier |
| [0030](0030-care-points.md)             | Un point pour chaque repas et chaque caca nettoyé, donné par la base, jamais annulé                  |
| [0031](0031-hidden-pages.md)            | Les pages gardées cachées par le routeur : un formulaire se remet à zéro avant de partir             |
| [0032](0032-routines.md)                | Routines : heures du téléphone, jours en bits, images et maximums du jeu, jamais de points retirés   |
| [0033](0033-creature-screen-layout.md)  | Un écran de créature rangé : barre fixe, « ＋ », garde-robe en feuille, scène, « Maintenant »        |
| [0034](0034-flutter-rewrite.md)         | Une application native en Flutter dans `mobile/`, même base Supabase, app web gelée                  |
| [0035](0035-native-sign-in.md)          | App native : connexion avec Apple ou Google, code par e-mail en secours, liaison des comptes         |
| [0036](0036-native-creature-design.md)  | Dessin de la créature native : silhouettes du web, ombres doubles, autocollant blanc, yeux colorés   |
| [0037](0037-native-touches.md)          | App native : vibration légère, feuille de partage, icône définitive et écran de lancement            |
| [0038](0038-apple-account.md)           | App native : Apple sur iPhone, révoqué à la suppression par une Edge Function, sans jeton gardé      |
| [0039](0039-publishing.md)              | Publier : pages publiques, fiches des stores, signature en CI ; l'app web reste en ligne, gelée      |
