# 0036 · Le dessin de la créature native : plus riche, toujours en aplats

- Statut : acceptée
- Date : 2026-12-20

## Contexte

L'app native redessine la créature en Flutter (ADR 0034). L'atelier de la US-54 a comparé deux pistes sur les mêmes silhouettes que `creature-v3.html` (maquettes : `docs/reference/creature-atelier.html`) :

- **piste A**, fidèle à l'app web, trait pour trait ;
- **piste B**, plus riche, toujours en aplats.

La famille a choisi la piste B.

## Décision

- **Les mêmes créatures que sur le web** :
  - mêmes silhouettes, mêmes trois espèces, mêmes cinq stades, mêmes œufs et mêmes six palettes de `game.ts` ;
  - les règles des ADR 0003, 0016 et 0017 ne changent pas (espèce cachée jusqu'à l'éclosion, couleur définitive).
- **Ce que la piste B ajoute, et que l'app web n'a pas** :
  - **Ombres** : une seconde bande d'ombre plus profonde, sous la première, et un liseré de lumière en haut à gauche de chaque forme.
  - **Contours** : un contour environ 30 % plus épais. Un contour blanc d'autocollant entoure la créature et l'œuf, et les détache de tout fond (scène, nuit, sommeil). Il est dessiné en traçant d'abord les mêmes chemins en blanc, avec un trait large.
  - **Yeux** : un iris à la couleur sombre de la palette, avec un reflet de la couleur du corps, un troisième éclat et une paupière dès le bébé. Les cils des grands stades restent.
  - **Joues** : un peu plus colorées, piquées de trois points de lumière.
  - **Un détail par espèce** : le bout de la queue clair pour le félin, des écailles sur la queue pour le dragon, une ombre douce sous les taches pour le faon.
- **Toujours des aplats** : ni dégradé, ni flou, ni texture. Le style rond et doux de CLAUDE.md reste la règle.
- **En Flutter**, chaque espèce reprend les chemins de `creature-atelier.html` en une liste d'aplats, peinte par un seul `CustomPainter`. Les ombres sont des croissants découpés dans la forme, comme sur le web. Les valeurs de forme vivent avec le dessin, les couleurs dans `game.dart`.
- **L'app web garde la piste A** : elle est gelée pendant la refonte (ADR 0034). Les deux apps montrent donc une créature un peu différente, mais reconnaissable.

## Conséquences

- La US-55 dessine la créature selon cette piste ; la US-56 l'anime (respiration, clignement, saut au toucher, oscillation de l'œuf).
- Les accessoires (ADR 0012) devront avoir les mêmes contours et le même autocollant, pour ne pas paraître collés par-dessus.
- Le contour blanc ajoute quelques points autour de la créature : la scène doit lui laisser cette marge.
