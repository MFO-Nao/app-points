# 0016 · Créature V2 : contour, volume en aplats, un corps par stade

- Statut : remplacée par [0017](0017-species.md) ; les dessins de la V2 ont été supprimés avec l'US-21. La fissure de l'œuf (`isAboutToHatch`, `EGG_CRACK_RATIO`) reste valable
- Date : 2026-12-10

## Contexte

La créature de la V1 était mignonne au début, mais elle ne faisait que grossir d'un stade à l'autre (US-18). On veut un rendu plus détaillé, avec du volume sans faire de la 3D, et une vraie maturité en grandissant, dans l'esprit de la première génération Pokémon, sans imiter aucun personnage. Public : un enfant de 7 ans. Maquette validée : `docs/reference/creature-v2.html`.

## Décision

- **Style sticker** : chaque forme a un contour dans la teinte foncée de sa palette.
- **Volume en aplats**, toujours sans dégradé ni filtre : `ShadedShape` pose la couleur, puis une ombre en croissant en bas à droite (la forme assombrie, recouverte de la même forme décalée vers la lumière), puis un reflet en haut à gauche, le tout découpé à la forme. Chaque découpe a son identifiant `useId`, pour que plusieurs créatures partagent un écran.
- **Un corps par stade** dans `src/components/creature/bodies/` (`BabyBody`, `SmallBody`, `BigBody`, `AdultBody`), au lieu d'un corps unique qui gagne des parties. Les petites parties communes (yeux, joues, bouche, ventre, pieds, crinière…) sont dans `parts/`, la géométrie (ellipses, piques de la crinière) dans `drawing.ts`.
- **La maturité** : la silhouette passe de la boule à la poire, puis à une tête distincte sur un corps droit ; les yeux passent de ronds à décidés, puis en amande avec sourcils ; la mèche du bébé devient une crinière en piques au stade grand, qui entoure la tête et descend le long du dos à l'adulte. La crinière est toujours derrière la créature.
- **Pas de petits détails illisibles en miniature** : ni langue, ni griffes, ni embout au bout de la queue, et pas d'ailes.
- **La fissure de l'œuf** est dérivée du total comme le stade : `isAboutToHatch` (`src/domain/progress.ts`) la montre à partir de `EGG_CRACK_RATIO` du chemin vers l'éclosion (`game.ts`, 2/3 en V1). `Creature` reçoit `cracked` et le libellé accessible l'annonce. L'éclosion fend l'œuf le long de sa frise en zigzag.
- **Tailles par stade** dans `STAGE_SCALE` (`drawing.ts`), partagées par `Creature` et `HatchingEgg`. Les accessoires ont leurs placements par stade dans `CreatureAccessories`, recalés sur les nouveaux corps.

## Conséquences

- Les animations ne changent pas : elles n'animent que `transform` et `opacity` (ADR 0004). Le clignement porte sur les pupilles, ou sur l'œil entier pour les yeux en amande de l'adulte.
- Plus de formes et de découpes SVG qu'en V1 (une douzaine de découpes pour l'adulte), sans filtre ni flou : à surveiller sur iPhone si d'autres espèces s'ajoutent.
- Une autre espèce serait un autre jeu de corps dans `bodies/`, avec ses placements d'accessoires.
- L'icône de l'app (`EggIcon.tsx`) garde l'ancien œuf : hors du périmètre de la US-18.
