# 0013 · Garde-robe : le choix de l'enfant enregistré, l'affichage dérivé

- Statut : acceptée
- Date : 2026-12-09

## Contexte

L'enfant choisit les accessoires que porte sa créature (US-14). Il regarde l'écran de l'un ou l'autre parent : la tenue doit être la même sur les deux téléphones. Les accessoires débloqués restent dérivés du total (ADR 0012).

## Décision

- **Seul le choix est stocké** : colonne `children.accessories` (liste d'identifiants, vide au départ). Les parents n'ont le droit de modifier que cette colonne, pour les enfants de leur famille (policy RLS `update`). La base n'exige que des identifiants simples ; l'app ignore ceux que le jeu ne connaît pas.
- **Porté = choisi et débloqué** : `wornAccessories` dans `src/domain/wardrobe.ts`. Un accessoire reverrouillé par une annulation n'est plus dessiné mais reste choisi : il revient quand le seuil est repassé. L'œuf ne porte rien.
- **Un emplacement par chapeau** (remplacé par les 4 postes de l'US-26, plus bas) : `slot: "hat"` dans `game.ts` pour le Bonnet et la Couronne. `toggleAccessory` retire l'autre accessoire du même emplacement ; les autres se combinent.
- **Affiché tout de suite** : `ChildrenProvider.dress` change la tenue à l'écran, l'enregistre, et remet l'ancienne avec un message si l'enregistrement échoue.
- **Synchronisation simple** : la liste des enfants est relue au retour au premier plan. Pas de Realtime sur `children` : une tenue change rarement, et l'autre téléphone la voit à sa prochaine ouverture.
- **Placement par stade** : `CreatureAccessories` place chaque accessoire (position, taille, inclinaison) pour chaque stade après l'œuf, devant le corps (la Fleur du côté opposé au Nœud, pour porter les deux). Les dessins viennent de `accessoryDrawings.tsx`, partagés avec `AccessoryIcon`. La page `/demo/creature` montre chaque accessoire à chaque stade et la tenue complète.

## Conséquences

- La garde-robe montre les 6 accessoires : un toucher pour les débloqués, le seuil pour les verrouillés. (Remplacé par l'US-26, plus bas.)
- Le nom accessible de la créature cite ce qu'elle porte (« …, avec nœud »).
- Un nouvel accessoire demande un dessin, une ligne de placement par stade et, s'il va sur la tête, `slot: "hat"`. (Depuis l'US-26, son poste.)

## Mise à jour (US-17)

Les accessoires suivent le tableau de référence du backlog : la Cape et la Couronne de fleurs sont remplacées par la Fleur et une Couronne dorée. Une tenue enregistrée avec un accessoire disparu est simplement relue sans lui (les identifiants inconnus sont ignorés à la lecture), sans migration.

## Mise à jour (US-20)

Sur les espèces (ADR 0017), les accessoires ne sont plus placés stade par stade : `outfitOf` (`species/outfit.tsx`) les cale sur la tête de la créature, dont chaque espèce donne les mesures à chaque stade (`heads`). Il n'y a donc qu'une règle de placement par accessoire pour les 12 silhouettes, et une tête manquante ne compile pas.

- **Trois couches**, dessinées par le corps à leur profondeur : au cou (l'écharpe, sous la tête, pour ne jamais cacher la bouche), chapeau, visage (lunettes, nœud, fleur).
- **Sous un chapeau**, la mèche ou la crête n'est pas dessinée. Les grandes cornes et les grands bois dépassent derrière lui ; au stade petit, ils passent devant, sinon il les cacherait.
- Les e2e vérifient dans le navigateur que rien ne cache les yeux (hors lunettes), la bouche, les oreilles, les cornes ou les bois, et que rien n'est coupé par le cadre.

Les placements par stade de la V2 (`CreatureAccessories`) ont été supprimés avec elle (US-21).

## Mise à jour (US-26)

La garde-robe est rangée par poste, et ne montre que ce qui est débloqué.

- **4 postes** : `SLOTS` dans `game.ts` (tête, yeux, cou, front). Chaque accessoire a un `slot`, et la créature en porte un par poste. La couche de dessin vient du poste, plus de l'accessoire.
- **Rien de grisé** : `wardrobeSlots` (`src/domain/wardrobe.ts`) ne rend que les accessoires débloqués et les postes qui en ont. Ce qui reste à gagner est une surprise, annoncée par la célébration.
- **Un poste ouvert à la fois** : toute la garde-robe tient en deux lignes, et l'enfant voit sa créature changer. Elle s'ouvre sur le poste du dernier accessoire débloqué.
- **Tenues déjà enregistrées** : le Nœud et la Fleur se portaient ensemble, ils partagent maintenant le front. Le dernier choisi est gardé, à la lecture, sans migration.
- **Le front** : les objets se posent sur son côté, là où un chapeau ne les cache pas.

## Mise à jour : l'app native (US-60)

L'app Flutter reprend les mêmes règles : `lib/domain/accessories.dart` et `lib/domain/wardrobe.dart` (miroirs de `accessories.ts` et `wardrobe.ts`), et les dessins et placements de `accessoryDrawings.tsx` et `outfit.tsx` dans `lib/components/creature/`, placés depuis la tête de chaque espèce.

- **Garde-robe** : « Garde-robe » s'ouvre depuis « ＋ » (ADR 0033), dans une feuille qui laisse la créature visible. Un toucher habille la créature tout de suite ; si la tenue n'est pas enregistrée, l'ancienne revient avec un message. La tenue choisie sur l'autre téléphone arrive par Realtime (mise à jour de `children`, déjà publiée, sans migration).
- **Pastille** : le nombre d'accessoires débloqués à la dernière ouverture de chaque garde-robe est gardé sur le téléphone (`shared_preferences`, déjà utilisé par Supabase pour la session) : chaque parent voit ce qui est nouveau pour lui. Sans stockage, l'app s'en souvient jusqu'à sa fermeture.
- **Partout** : la créature porte sa tenue sur l'écran de l'enfant, sa carte d'accueil et ses célébrations ; VoiceOver la lit (« , avec … »). Un œuf ne porte rien.
- **Célébration** : chaque accessoire débloqué est annoncé (« Nouvel accessoire ! »), après le nouveau stade, par seuil croissant.
