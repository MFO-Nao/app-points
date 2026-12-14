# 0012 · Accessoires : dérivés du total, célébrés un par un

- Statut : acceptée
- Date : 2026-12-09

## Contexte

Entre deux évolutions, l'enfant doit gagner des récompenses (US-13). Six accessoires se débloquent à des seuils fixes, et chaque déblocage se fête. US-14 permettra ensuite de les faire porter à la créature.

## Décision

- **Configuration** : `ACCESSORIES` dans `src/config/game.ts` (identifiant, nom, seuil). Deux accessoires entre chaque paire de stades après l'éclosion, jamais sur un seuil de stade : 60, 100, 200, 280, 500 et 650 points (tableau de référence du backlog, US-17). Un test de la config vérifie ces règles.
- **Dérivés, jamais stockés** : `unlockedAccessories(total)` et `accessoriesCrossed(avant, après)` dans `src/domain/accessories.ts`, fonctions pures. Pas de table ni de migration. Comme pour les stades, annuler un point peut reverrouiller un accessoire, et le repasser le fête de nouveau.
- **Célébrations en file** : chaque hausse du total, d'où qu'elle vienne, ajoute le nouveau stade puis chaque accessoire franchi, par seuil croissant. Elles s'affichent une à la fois ; fermer l'une ouvre la suivante. Un rattrapage qui franchit plusieurs seuils les montre donc tous.
- **Une seule boîte de célébration** : `CelebrationDialog` (plein écran, confettis, fermeture au toucher) est partagée par `EvolutionCelebration` et `AccessoryCelebration`.
- **Dessin** : `AccessoryIcon`, un SVG plat par accessoire, couleurs propres à l'accessoire. Les icônes figurent sur `/demo/creature`. Leur placement sur la créature, stade par stade, viendra avec la US-14.

## Conséquences

- L'écran de l'enfant liste ses accessoires débloqués (lecture seule pour l'instant).
- Changer un seuil ou ajouter un accessoire se fait dans `game.ts`, plus un dessin dans `AccessoryIcon`.

## Mise à jour (US-27)

16 accessoires, 4 par poste (ADR 0013). Les seuils des 6 premiers n'ont pas bougé : personne ne perd un accessoire gagné.

- Chaque poste a un premier objet avant le stade Petit, pour que le choix commence tôt, et trois objets restent à gagner après le stade Adulte.
- Un objet dont le seuil était déjà dépassé apparaît dans la garde-robe sans célébration : le déblocage est dérivé, rien ne dit qu'il est nouveau.
- Un nouvel accessoire demande une ligne dans `game.ts` (avec son poste), un dessin et un placement. Les e2e le vérifient sur les 3 espèces et les 4 stades.
