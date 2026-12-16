# CLAUDE.md

## Produit

**Éclo** est une web app familiale (PWA installée sur iPhone) : les parents donnent des points à leurs enfants pour leurs bons comportements, et chaque enfant fait grandir une créature virtuelle, de l'œuf à l'adulte, qui débloque des accessoires à des paliers fixes.

Utilisateurs : 2 parents, chacun sur iPhone, dans une même famille. Les enfants n'ont pas de compte : ils regardent l'écran du parent et touchent leur créature.

Spec complète et backlog : voir la spec V1 (doc partagé). Travailler **une user story à la fois**, dans l'ordre du backlog.

## Règles du jeu (à ne jamais enfreindre)

- Les points sont cumulatifs et ne baissent jamais. Aucune fonctionnalité de retrait de points ou de punition.
- Deux exceptions : annuler un point donné par erreur dans les 5 minutes (suppression de la ligne `point_events`), et l'effacement demandé par un parent (remise à zéro, ou suppression du compte du dernier parent), qui efface tous les enfants de la famille, jamais un seul (voir `docs/adr/0019-erase-data.md`).
- Le stade et les accessoires débloqués sont **dérivés** du total de points et de la config. Ils ne sont jamais stockés en base.
- Toutes les valeurs de jeu (maximum de points par don, seuils des stades et des accessoires, palettes de couleurs) vivent dans `src/config/game.ts`. Aucune valeur de jeu en dur ailleurs, ni dans le code ni dans les tests : `npm run check:config` (lancé par la CI) le vérifie (voir `docs/adr/0015-game-tuning.md`).
- Même barème pour tous les enfants en V1. Pas de classement ni de comparaison entre enfants.
- Hors V1 (ne pas implémenter sans demande explicite) : missions, boutique, récompenses réelles, parcours par âge, notifications push.

## Stack

- Next.js (App Router), TypeScript en mode strict, Tailwind CSS
- Créature en SVG paramétrique (composant React), animée en CSS (`@keyframes` sur `transform` et `opacity`). Framer Motion seulement si une animation ne peut pas se faire en CSS (voir `docs/adr/0004-creature-animations.md`)
- Supabase : Auth (code OTP à 6 chiffres par e-mail, **pas de lien magique** car une PWA iOS ne partage pas sa session avec Safari), Postgres avec RLS, Realtime
- Hébergement Vercel (offre Hobby), déploiement automatique depuis `main`. Production : https://app-points.vercel.app (projet Vercel `app-points`). Pour utiliser la CLI Vercel dans ce poste : `npx vercel@latest <commande> --global-config C:\dev\.vercel-global` (dossier hors dépôt, contient le jeton de connexion).
- Budget : 0 €. Ne proposer aucun service payant ni dépendance nécessitant un abonnement.

## Commandes

```bash
npm run dev           # serveur local
npm run lint          # ESLint
npm run typecheck     # next typegen + tsc --noEmit
npm run format        # Prettier (écriture) ; format:check pour vérifier
npm test              # Vitest + couverture (100 % exigé sur src/domain)
npm run test:e2e      # build, puis Playwright sur ce build (WebKit, profil iPhone) ; E2E_DEV=1 npx playwright test … sur le serveur local
npm run build         # build de production
npm run check:config  # rejoue types, tests et e2e avec d'autres valeurs de jeu (game.ts seul)
npx supabase migration new <nom>   # nouvelle migration SQL
```

Avant de déclarer une story terminée : `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build` et `npm run check:config` passent sans erreur. La CI GitHub Actions (`.github/workflows/ci.yml`) lance les mêmes contrôles sur chaque pull request ; la fusion sur `main` est bloquée si l'un échoue.

Le hook pre-commit (Husky + lint-staged) formate et corrige les fichiers indexés, puis vérifie les types. Ne jamais le contourner (`--no-verify`).

Next.js 16 : lire `AGENTS.md` et la doc embarquée dans `node_modules/next/dist/docs/` avant d'utiliser une API Next.js (des conventions ont changé).

## Structure

Trois couches, chacune remplaçable sans toucher aux autres :

```
src/
  domain/              # COUCHE DOMAINE : fonctions pures (stage, progress, unlockedAccessories, règle d'annulation)
                       #   sans React, Next.js ni Supabase ; tests *.test.ts à côté, couverture 100 %
  data/                # COUCHE DONNÉES : seul endroit qui importe Supabase ; repositories typés, Zod aux frontières
  app/                 # COUCHE INTERFACE : routes Next.js (App Router)
  features/            #   composants et hooks par fonctionnalité (give-points/, history/…)
  components/
    brand/             #   EggIcon.tsx (icônes de l'app générées par next/og)
    creature/          #   Creature.tsx, parties SVG, accessoires, animations
    ui/                #   boutons, feuilles, jauges
  config/game.ts       # toutes les valeurs de jeu
  config/theme.ts      # nom de l'app et couleurs de l'interface (miroir dans app/globals.css)
e2e/                   # tests Playwright
supabase/migrations/   # migrations SQL, RLS incluse
supabase/tests/        # tests des migrations et de la RLS sur PGlite (Postgres dans Node)
docs/adr/              # décisions d'architecture (une note courte par décision)
docs/reference/        # prototypes de la créature (V0, V2, V3 : références visuelles)
public/                # fichiers statiques (vide pour l'instant)
```

PWA : le manifeste est généré par `src/app/manifest.ts`, les icônes par `src/app/icon.tsx` et `src/app/apple-icon.tsx` (voir `docs/adr/0002-pwa-icons.md`). Pas de fichier image à maintenir dans `public/`.

Créature : `<Creature species stage color cracked />` dessine la créature en SVG (voir `docs/adr/0003-creature-svg.md` et `0017-species.md`) : contour, volume en aplats sans dégradé (`SoftShape`), un corps par espèce qui mûrit à chaque stade, maquette `docs/reference/creature-v3.html`. L'œuf se fissure à l'approche de l'éclosion (`isAboutToHatch`, `EGG_CRACK_RATIO`). Les stades et palettes viennent de `game.ts`, les formes restent dans le composant. Accessoires : 16, 4 par poste, seuils dans `game.ts`, débloqués d'après le total (`src/domain/accessories.ts`, jamais stockés), dessinés par `AccessoryIcon` ; chaque déblocage a sa célébration, à la suite de celle du stade (voir `docs/adr/0012-accessories.md`). Garde-robe sur l'écran de l'enfant, rangée en 4 postes (`SLOTS` dans `game.ts` : tête, yeux, cou, front) : elle ne montre que les accessoires débloqués, et la créature en porte un par poste, parmi ceux choisis et débloqués (`src/domain/wardrobe.ts`), placés d'après sa tête (voir `docs/adr/0013-wardrobe.md`). La page `/demo/creature` montre, espèce par espèce, toutes les combinaisons pour relire le visuel.

Espèces : félin, dragon et faon, listés dans `SPECIES` (`game.ts`), dessinés dans `components/creature/species/<espèce>/` avec un tableau de mesures par stade. `species` est obligatoire dans `Creature`, `HatchingEgg` et `EvolutionCelebration`. L'enfant choisit son œuf une fois pour toutes sur « Nouvel œuf » (`EggPicker`) ; l'espèce est enregistrée dans `children.species`, annoncée à l'éclosion (`reveal` dans `game.ts`). Les accessoires se calent sur la tête de l'espèce (`heads`, `species/outfit.tsx`), en trois couches dessinées par le corps : cou, chapeau, visage. L'espèce n'est jamais montrée ni lue par VoiceOver avant l'éclosion : seul le type d'œuf l'est (voir `docs/adr/0017-species.md`).

Sons : notes jouées par le téléphone avec la Web Audio API, sans fichier audio (`src/features/sound/sounds.ts`) : toucher, évolution, accessoire. Réglage « Sons » par téléphone, gardé dans le stockage local (voir `docs/adr/0014-sounds.md`).

Connexion : code à 6 chiffres par e-mail avec Supabase Auth, session côté navigateur, `AuthGate` devant l'accueil (voir `docs/adr/0006-auth-otp.md`).

Enfants : table `children` par famille (RLS : lecture, ajout, et modification de la seule colonne `accessories`, la tenue choisie), couleur et espèce (celle de l'œuf choisi) définitives, vérifiées par l'app avec `game.ts`, liste chargée par `ChildrenProvider` dans le layout et relue au retour au premier plan ; accueil = une carte par enfant (créature habillée, stade, jauge, points restants, `ChildCard`), `/enfants/nouveau`, `/enfants/<id>` (voir `docs/adr/0008-children.md` et `0013-wardrobe.md`).

Famille : tables `families` et `family_members`, écriture uniquement par les fonctions SQL `create_family` et `join_family`, deux parents au plus, RLS testée sur PGlite dans `supabase/tests` (voir `docs/adr/0007-family.md`). `AuthGate` et `FamilyGate` vivent dans `src/app/(family)/layout.tsx`, partagé par l'accueil et `/reglages`.

Données : « Remettre à zéro » (`/reglages/remise-a-zero`, `src/features/account/`) efface tous les enfants de la famille et leurs points par la fonction SQL `reset_family` ; « Supprimer mon compte » (`/reglages/suppression-compte`) supprime le compte par `delete_account`, et la famille avec son dernier parent. Il faut écrire un mot pour confirmer (voir `docs/adr/0019-erase-data.md`).

Points : le parent choisit le nombre de points avec un curseur (`PointsSlider`, de 1 à `MAX_POINTS_PER_GIFT`, départ à `DEFAULT_POINTS_PER_GIFT`) et écrit le motif (règles dans `src/domain/gift.ts`, voir `docs/adr/0018-free-gifts.md`). Table `point_events` (une ligne par don, motif dans `reason`, vide pour les anciens points par catégorie, famille, parent et date remplis par la base, RLS lecture, ajout, et suppression par le parent qui a donné le point dans les 5 minutes), total par enfant calculé par la vue `child_points`, chargé par `PointsProvider` dans le layout et relu à chaque message Supabase Realtime et au retour au premier plan (logique dans `pointsStore` et `childrenStore`, sans React et testée avec une horloge simulée, voir `docs/adr/0025-sync-stores.md`) ; la feuille attend l'enregistrement, et la créature réagit à toute hausse de son total, quel que soit le téléphone. Historique par enfant sur `/enfants/<id>/historique`, par pages de 30, avec « Annuler » (voir `docs/adr/0009-point-events.md`, `0010-realtime-sync.md` et `0011-history-undo.md`). Toute requête Supabase abandonne après 15 s (`fetchWithTimeout`). Zod valide les données relues aux frontières de `src/data`.

Sécurité : en-têtes HTTP (CSP, cadres interdits, `nosniff`…) construits par `src/config/security.ts` et envoyés par `next.config.ts` sur toutes les routes. Le navigateur ne contacte que l'app et le projet Supabase : tout nouveau service doit être ajouté à `connect-src`. Pas d'`eval` en production : Zod s'importe de `src/data/zod.ts` (`jitless`). Dependabot propose les mises à jour chaque semaine (voir `docs/adr/0020-security-headers.md`). Limites tenues par la base, qui ne sont pas des valeurs de jeu : 10 codes famille inconnus par heure et par compte (table `family_join_failures`, un code inconnu renvoie « aucune famille » sans lever d'erreur), 20 enfants par famille, 1 000 points au plus par don (voir `docs/adr/0021-abuse-limits.md`).

Les frontières sont vérifiées par ESLint (`no-restricted-imports` dans `eslint.config.mjs`) : Supabase interdit hors de `src/data`, et React, Next.js et `src/data` interdits dans `src/domain`.

## Conventions

- Code, noms de variables, commentaires et commits en anglais. Textes de l'interface en français.
- Composants fonctionnels React, un composant par fichier, nommage PascalCase.
- La logique de jeu reste dans des fonctions pures de `src/domain/`, testables sans UI. L'interface appelle le domaine et les repositories de `src/data`, jamais Supabase directement.
- Toute décision structurante fait l'objet d'une note courte dans `docs/adr/NNNN-titre.md`.
- Le dépôt GitHub est public : rien de personnel ni de secret dans le code, les commits ou la doc (la spec reste hors dépôt).
- Pas de nouvelle dépendance sans le signaler et expliquer pourquoi dans le plan.
- Chaque table Supabase a des règles RLS : un parent ne lit et n'écrit que les données de sa famille.
- Secrets uniquement dans `.env.local` (jamais commité). Seule la clé publique `anon` côté client.
- Commits petits et fréquents, un par étape qui fonctionne.

## Design

- Mobile first, pensé pour un iPhone tenu à une main. Cibles tactiles de 44 px minimum.
- Style rond, doux, épuré (kawaii) : aplats de couleur, pas de dégradés, beaucoup d'espace.
- Créature originale : ne jamais imiter un personnage existant (Pokémon, Tamagotchi, Oolee, Foodvisor…).
- Partir de la maquette `docs/reference/creature-v3.html` (précédentes : `creature-v2.html`, `creature-v0.html`) : 3 espèces aux visages toujours amicaux, 5 stades (œuf, bébé, petit, grand, adulte) qui mûrissent, palette par enfant (corps, détails foncés, ventre clair), contour et volume en aplats, animations de respiration, clignement, saut au toucher avec cœurs, oscillation de l'œuf.
- Animations fluides sur iPhone : animer `transform` et `opacity` uniquement.

## Façon de travailler

1. Commencer chaque story en mode plan : lister les fichiers touchés et les étapes, attendre validation.
2. Implémenter par petites étapes, vérifier lint et types à chaque étape.
3. Terminer en listant les critères d'acceptation de la story et comment chacun est satisfait.
4. Si une décision de conception apparaît, la proposer pour ajout dans ce fichier.
5. Avant de déclarer la story terminée, lancer le subagent `qa-us` sur la story (critères d'acceptation dans `docs/backlog.md`). S'il rend « À CORRIGER », corriger chaque point puis le relancer jusqu'à « VALIDÉE ». Transmettre son rapport tel quel, sans le résumer ni le contourner.
6. Travailler sur une branche `story/US-xx-nom`, puis fusionner par pull request avec la CI au vert. Jamais de commit direct sur `main`.
7. Chaque pull request reçoit un aperçu Vercel : le tester sur iPhone (connecté à Vercel dans Safari, les aperçus étant protégés), et lancer les tests e2e contre lui avec `PLAYWRIGHT_BASE_URL`. Après la fusion, vérifier que la production est à jour.
