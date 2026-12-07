# CLAUDE.md

## Produit

Web app familiale (PWA installée sur iPhone) : les parents donnent des points à leurs enfants pour leurs bons comportements, et chaque enfant fait grandir une créature virtuelle, de l'œuf à l'adulte, qui débloque des accessoires à des paliers fixes.

Utilisateurs : 2 parents, chacun sur iPhone, dans une même famille. Les enfants n'ont pas de compte : ils regardent l'écran du parent et touchent leur créature.

Spec complète et backlog : voir la spec V1 (doc partagé). Travailler **une user story à la fois**, dans l'ordre du backlog.

## Règles du jeu (à ne jamais enfreindre)

- Les points sont cumulatifs et ne baissent jamais. Aucune fonctionnalité de retrait de points ou de punition.
- Seule exception : annuler un point donné par erreur dans les 5 minutes (suppression de la ligne `point_events`).
- Le stade et les accessoires débloqués sont **dérivés** du total de points et de la config. Ils ne sont jamais stockés en base.
- Toutes les valeurs de jeu (catégories, points par catégorie, seuils des stades et des accessoires, palettes de couleurs) vivent dans `src/config/game.ts`. Aucune valeur de jeu en dur ailleurs.
- Même barème pour tous les enfants en V1. Pas de classement ni de comparaison entre enfants.
- Hors V1 (ne pas implémenter sans demande explicite) : missions, boutique, récompenses réelles, espèces multiples, parcours par âge, notifications push.

## Stack

- Next.js (App Router), TypeScript en mode strict, Tailwind CSS
- Framer Motion pour les animations ; créature en SVG paramétrique (composant React)
- Supabase : Auth (code OTP à 6 chiffres par e-mail, **pas de lien magique** car une PWA iOS ne partage pas sa session avec Safari), Postgres avec RLS, Realtime
- Hébergement Vercel (offre Hobby), déploiement automatique depuis `main`
- Budget : 0 €. Ne proposer aucun service payant ni dépendance nécessitant un abonnement.

## Commandes

```bash
npm run dev        # serveur local
npm run lint       # ESLint
npm run typecheck  # tsc --noEmit
npm run build      # build de production
npx supabase migration new <nom>   # nouvelle migration SQL
```

Avant de déclarer une story terminée : `npm run lint`, `npm run typecheck` et `npm run build` passent sans erreur.

## Structure

```
src/
  app/                 # routes Next.js (App Router)
  components/
    creature/          # Creature.tsx, parties SVG, accessoires, animations
    ui/                # boutons, feuilles, jauges
  config/game.ts       # toutes les valeurs de jeu
  lib/
    game.ts            # fonctions pures : stage(total), unlockedAccessories(total), progress(total)
    supabase/          # clients Supabase (navigateur et serveur)
  hooks/               # hooks React (données, realtime)
supabase/migrations/   # migrations SQL, RLS incluse
docs/reference/        # prototype créature V0 (référence visuelle)
public/                # manifest, icônes PWA
```

## Conventions

- Code, noms de variables, commentaires et commits en anglais. Textes de l'interface en français.
- Composants fonctionnels React, un composant par fichier, nommage PascalCase.
- La logique de jeu reste dans des fonctions pures de `src/lib/game.ts`, testables sans UI.
- Pas de nouvelle dépendance sans le signaler et expliquer pourquoi dans le plan.
- Chaque table Supabase a des règles RLS : un parent ne lit et n'écrit que les données de sa famille.
- Secrets uniquement dans `.env.local` (jamais commité). Seule la clé publique `anon` côté client.
- Commits petits et fréquents, un par étape qui fonctionne.

## Design

- Mobile first, pensé pour un iPhone tenu à une main. Cibles tactiles de 44 px minimum.
- Style rond, doux, épuré (kawaii) : aplats de couleur, pas de dégradés, beaucoup d'espace.
- Créature originale : ne jamais imiter un personnage existant (Pokémon, Tamagotchi, Oolee, Foodvisor…).
- Partir du prototype `docs/reference/creature-v0.html` : 5 stades (œuf, bébé, petit, grand, adulte), palette par enfant (corps, détails foncés, ventre clair), animations de respiration, clignement, saut au toucher avec cœurs, oscillation de l'œuf.
- Animations fluides sur iPhone : animer `transform` et `opacity` uniquement.

## Façon de travailler

1. Commencer chaque story en mode plan : lister les fichiers touchés et les étapes, attendre validation.
2. Implémenter par petites étapes, vérifier lint et types à chaque étape.
3. Terminer en listant les critères d'acceptation de la story et comment chacun est satisfait.
4. Si une décision de conception apparaît, la proposer pour ajout dans ce fichier.
