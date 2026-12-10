# 0003 · Créature : SVG paramétrique, formes dans le composant, palettes dans la config

- Statut : acceptée, dessin remplacé par la créature V2 (ADR 0016)
- Date : 2026-12-08

## Contexte

La créature doit s'afficher à 5 stades et en 6 couleurs à partir de deux paramètres (US-03). Elle sera ensuite animée (US-04), habillée d'accessoires (US-13, US-14) et ses seuils seront réglés sans toucher au code (US-17). Budget de 0 €, pas d'image à maintenir.

## Décision

- **Dessin en SVG par du code** dans `src/components/creature/`, repris du prototype `docs/reference/creature-v0.html` : `Creature.tsx` reçoit `stage` et `color`, `Egg.tsx` dessine l'œuf, `CreatureBody.tsx` le corps éclos. Les parties s'ajoutent avec les stades : oreilles et bras (petit), queue et taches (grand), ailes (adulte).
- **Valeurs de jeu dans `src/config/game.ts`** : liste ordonnée des stades avec leur seuil, et les 6 palettes (corps, détails foncés, ventre clair). Les types `StageId` et `PaletteId` en sont déduits, donc un stade ou une couleur inconnus sont refusés à la compilation.
- **Apparence dans le composant** : formes, taille de chaque stade, couleur des yeux, des joues et de l'ombre. Ce ne sont pas des valeurs de jeu mais la description de l'espèce ; une deuxième espèce serait un autre ensemble de parties.
- **Composant statique** à l'origine, sans `"use client"`. Depuis la US-04, il est client pour réagir au toucher (voir ADR 0004).
- **Page de démonstration publique** `/demo/creature`, sans lien depuis l'app : elle montre les 30 combinaisons pour relire le visuel sur iPhone. Elle ne contient aucune donnée personnelle.

## Conséquences

- Changer une couleur de palette se fait en une ligne dans `game.ts` ; la page de démonstration sert à valider le résultat.
- Les tests unitaires rendent le composant en HTML statique avec `react-dom/server` : pas de dépendance de test supplémentaire.
- Les joues ont une teinte fixe (`#e5636b`), plus soutenue que celle du prototype, pour rester visibles sur les palettes corail et rose.
- L'icône de l'app (`EggIcon.tsx`, ADR 0002) redessine l'œuf séparément, car `ImageResponse` ne prend pas les composants de la créature tels quels.

## Mise à jour (US-18)

Le dessin a été refait : contour, volume en aplats et un corps par stade dans `bodies/` au lieu de `CreatureBody.tsx`, crinière à la place des ailes, fissure de l'œuf avant l'éclosion. Voir `docs/adr/0016-creature-v2.md`. Le reste de cette décision (SVG par du code, valeurs de jeu dans `game.ts`, apparence dans le composant, page de démonstration) ne change pas.
