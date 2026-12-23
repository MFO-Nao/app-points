# CLAUDE.md

## Produit

**Éclo** est une PWA familiale sur iPhone : les parents donnent des points à leurs enfants pour leurs bons comportements, et chaque enfant fait grandir une créature, de l'œuf à l'adulte, qui débloque des accessoires à des paliers fixes. Deux parents par famille, chacun sur son iPhone ; les enfants n'ont pas de compte, ils regardent l'écran du parent et touchent leur créature.

Spec V1 (doc partagé) et backlog (`docs/backlog.md`) : travailler **une user story à la fois**, dans l'ordre du backlog.

## Règles du jeu (à ne jamais enfreindre)

- Les points s'additionnent et ne baissent jamais. Aucun retrait de points ni punition, même pour une mission manquée (ADR 0027).
- Deux exceptions : annuler un point donné par erreur dans les 5 minutes (ligne `point_events` supprimée), et l'effacement demandé par un parent (remise à zéro, ou suppression du dernier compte), qui efface tous les enfants de la famille, jamais un seul (ADR 0019).
- Le stade et les accessoires débloqués sont **dérivés** du total et de la config, jamais stockés en base.
- Toutes les valeurs de jeu (points par don, seuils, palettes, espèces) vivent dans `src/config/game.ts`, jamais en dur dans le code ni les tests : `npm run check:config` le vérifie (ADR 0015, 0026). Les limites tenues par la base (20 enfants, 1 000 points par don, codes famille…) ne sont pas des valeurs de jeu (ADR 0021).
- Même barème pour tous les enfants en V1, sans classement ni comparaison entre eux.
- La couleur et l'espèce d'un enfant sont définitives. L'espèce n'est jamais montrée ni lue par VoiceOver avant l'éclosion : seul le type d'œuf l'est (ADR 0017).
- Hors V1, sauf demande explicite : boutique, récompenses réelles, parcours par âge, notifications push.

## Stack

- Next.js 16 (App Router), TypeScript strict, Tailwind CSS. Lire `AGENTS.md` et `node_modules/next/dist/docs/` avant toute API Next.js (conventions changées).
- Créature en SVG paramétrique animée en CSS ; Framer Motion seulement si le CSS ne suffit pas (ADR 0004).
- Supabase : Auth par code à 6 chiffres (**pas de lien magique** : une PWA iOS ne partage pas la session de Safari), Postgres avec RLS, Realtime.
- Vercel (Hobby), depuis `main` : https://app-points.vercel.app (projet `app-points`). CLI : `npx vercel@latest <commande> --global-config C:\dev\.vercel-global` (jeton hors dépôt).
- Budget : 0 €. Aucun service payant ni abonnement.

## Commandes

```bash
npm run dev
npm run lint          # ESLint
npm run typecheck     # next typegen + tsc --noEmit
npm run format        # Prettier ; format:check pour vérifier
npm test              # Vitest, couverture 100 % sur src/domain et les stores
npm run test:e2e      # build puis Playwright (WebKit, iPhone) ; E2E_DEV=1 : serveur local
npm run build
npm run check:config  # types, tests et e2e avec d'autres valeurs de jeu
npx supabase migration new <nom>
```

App native Flutter (`mobile/`, ADR 0034) : commandes dans `mobile/README.md` (`dart format`, `flutter analyze --fatal-infos`, `flutter test --coverage`, `tool/check_coverage.dart`, `scripts/game-json.mjs --check`). La CI les lance aussi, et construit l'app Android et l'app iOS (sur macOS).

Une story n'est terminée que si lint, typecheck, test, test:e2e, build et check:config passent. La CI (`.github/workflows/ci.yml`) les lance sur chaque PR et bloque la fusion si l'une échoue.

Hook pre-commit : refuse un `game.ts` aux valeurs de test, formate, vérifie les types. Jamais de `--no-verify`.

## Structure

Trois couches indépendantes, frontières vérifiées par ESLint (`no-restricted-imports`) : Supabase interdit hors de `src/data`, et React, Next.js et `src/data` interdits dans `src/domain`.

```
src/domain/      # DOMAINE : fonctions pures, tests à côté, couverture 100 %
src/data/        # DONNÉES : seul accès à Supabase, Zod aux frontières, Result (ADR 0024)
src/app/         # INTERFACE : routes Next.js
src/features/    #   par fonctionnalité (give-points/, history/…)
src/components/  #   creature/, ui/ (boutons, feuilles, jauges), brand/
src/config/      # game.ts (valeurs de jeu), theme.ts (miroir dans globals.css), security.ts
e2e/  scripts/  supabase/migrations/ (RLS incluse)  supabase/tests/ (PGlite)
supabase/functions/  # revoke-apple, seul code serveur (ADR 0038)
mobile/          # app native Flutter : lib/domain, lib/data (seul accès à Supabase), lib/features, lib/components, lib/config/game.dart (miroir de game.ts)
docs/adr/        # décisions, index README.md ; docs/reference/ : maquettes
public/          # vide : manifeste et icônes générés par code (ADR 0002)
```

Détail des fonctionnalités dans les ADR (index : `docs/adr/README.md`) : créature et espèces 0003, 0016, 0017 (`/demo/creature`) ; accessoires, garde-robe et cadeaux sur la jauge 0012, 0013, 0029 ; sons 0014 ; connexion et famille 0006, 0007 ; enfants 0008 ; points, synchronisation et historique 0009, 0010, 0011, 0018, 0025 ; effacement 0019 ; sécurité et limites 0020, 0021 ; missions 0027 ; soins (repas, cacas, sommeil) 0028, et leurs points 0030 ; routines 0032 ; écran de la créature (barre fixe, « ＋ », garde-robe en feuille, scène, « Maintenant ») 0033 ; refonte native en Flutter (`mobile/`, itérations 18 à 28) 0034, sa connexion Apple et Google 0035, et la révocation d'Apple à la suppression 0038, sa publication (`docs/stores.md`, pages publiques, avenir de l'app web) 0039, et le dessin de sa créature (piste B de `docs/reference/creature-atelier.html`) 0036, ses vibrations, son partage, son icône et son écran de lancement 0037.

## Conventions

- Code, commentaires et commits en anglais ; interface en français.
- Composants fonctionnels, un par fichier, en PascalCase.
- La logique de jeu reste dans des fonctions pures de `src/domain/`. L'interface appelle le domaine et les repositories de `src/data`, jamais Supabase.
- Toute décision structurante a sa note courte `docs/adr/NNNN-titre.md`, listée dans l'index ; CLAUDE.md n'y renvoie qu'en une ligne.
- Dépôt GitHub public : rien de personnel ni de secret dans le code, les commits ou la doc (spec hors dépôt).
- Toute nouvelle dépendance est signalée et justifiée dans le plan.
- RLS sur chaque table : un parent ne lit et n'écrit que les données de sa famille.
- Secrets uniquement dans `.env.local` (jamais commité) ; seule la clé `anon` côté client.
- Le navigateur ne contacte que l'app et Supabase : tout nouveau service va dans `connect-src`. Pas d'`eval` : Zod s'importe de `src/data/zod.ts` (ADR 0020).
- Next.js garde les pages quittées, cachées avec leur état : un formulaire se remet à zéro avant de changer de page (ADR 0031).
- Un petit commit par étape qui fonctionne.

## Design

- Mobile first, iPhone tenu à une main, cibles tactiles de 44 px minimum.
- Style rond, doux, épuré (kawaii) : aplats, pas de dégradés, de l'espace.
- Créature originale : n'imiter aucun personnage existant (Pokémon, Tamagotchi, Oolee, Foodvisor…).
- Maquette `docs/reference/creature-v3.html` : 3 espèces aux visages amicaux, 5 stades qui mûrissent, palette par enfant, contour et volume en aplats ; respiration, clignement, saut au toucher avec cœurs, oscillation de l'œuf.
- Animations fluides sur iPhone : animer `transform` et `opacity` uniquement.

## Façon de travailler

1. Commencer en mode plan : fichiers touchés et étapes, attendre validation.
2. Avancer par petites étapes, lint et types vérifiés à chacune.
3. Terminer en listant les critères d'acceptation et comment chacun est satisfait.
4. Si une décision de conception apparaît, la proposer pour ajout (ADR, et une ligne ici).
5. Avant de déclarer la story terminée, lancer le subagent `qa-us`, limité au périmètre de la story (la recette complète est faite avant lui et par la CI) ; s'il rend « À CORRIGER », corriger puis le relancer jusqu'à « VALIDÉE ». Transmettre son rapport tel quel, sans le résumer ni le contourner.
6. Travailler sur une branche `story/US-xx-nom`, puis fusionner par pull request avec la CI au vert. Jamais de commit direct sur `main`.
7. Tester l'aperçu Vercel de chaque pull request sur iPhone (Safari connecté à Vercel) et lancer les e2e contre lui (`PLAYWRIGHT_BASE_URL`). Après la fusion, vérifier la production.
