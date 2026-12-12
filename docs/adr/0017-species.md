# 0017 · Trois espèces : félin, dragon, faon

- Statut : acceptée
- Date : 2026-12-11

## Contexte

Les deux derniers stades de la créature V2 (ADR 0016) n'ont pas plu : trop massifs, air trop sévère. Les trois pistes proposées pour les remplacer ont toutes été retenues : l'enfant choisira un type d'œuf et une couleur. Maquette validée : `docs/reference/creature-v3.html`. Livraison en trois stories : dessins (US-19), accessoires (US-20), choix de l'œuf et bascule de l'app (US-21).

## Décision

- **Trois silhouettes sans rapport entre elles** : le félin est assis avec un panache, le dragon est debout avec des cornes et des oreilles en éventail, le faon est sur quatre pattes avec des bois. Chacune se reconnaît sans la couleur. Les visages restent amicaux à tous les stades : la maturité vient de la silhouette et de ces attributs.
- **Trois œufs reconnaissables à leur contour** : rond avec une touffe (tigré), haut et pointu (à écailles), dodu avec deux feuilles (tacheté).
- **La liste des espèces est une valeur de jeu** : `SPECIES` dans `game.ts` donne l'identifiant, le nom de l'espèce et celui de l'œuf. Les dessins sont dans `src/components/creature/species/<espèce>/`, réunis par `SPECIES_DRAWINGS`, typé `Record<SpeciesId, SpeciesDrawing>` : une espèce sans dessin ne compile pas.
- **Un corps par espèce, piloté par un tableau de mesures par stade** (`SHAPES`), au lieu d'un composant par stade comme en V2. Les quatre stades partagent les mêmes tracés, ce qui évite douze corps à maintenir.
- **Contour plus fin** (2,6) et ombre en une seule passe : `SoftShape` remplace `ShadedShape`, supprimé avec la V2.
- **L'espèce est une surprise** : avant l'éclosion, le libellé accessible ne donne que le type d'œuf (« œuf tigré »), l'espèce après seulement (« félin »). L'éclosion aussi n'annonce que l'œuf, encore fermé quand elle commence.
- **L'éclosion fend chaque œuf** à la hauteur donnée par son dessin (`shell.splitAt`), avec les animations existantes.
- **`species` est obligatoire dans `Creature`, `HatchingEgg` et `EvolutionCelebration`** (US-21) : un écran qui l'oublie ne compile pas. L'espèce est enregistrée avec l'enfant (voir [0008](0008-children.md)).
- **Le choix de l'œuf ne dit rien de l'espèce** : `EggPicker` ne montre et ne lit que le type d'œuf. À l'éclosion, la célébration annonce l'espèce (`reveal` dans `game.ts`) une fois le bébé sorti. Derrière elle, l'écran de l'enfant garde l'œuf jusqu'à sa fermeture, sinon le bébé se verrait avant que l'œuf se fende. Si les points mènent au-delà du bébé, l'éclosion est célébrée d'abord. Les e2e vérifient qu'aucun écran ne la nomme avant.
- **Les animations pivotent autour de l'origine du dessin**, où sont les pieds, et non du bas de sa boîte : celle-ci compte aussi ce qui est masqué par une découpe (ombres, motifs), bien plus grand que la créature. Tout nouveau dessin doit donc être posé sur l'origine.

## Conséquences

- Les accessoires se placent d'après la tête de chaque espèce (US-20, voir [0013](0013-wardrobe.md)).
- Le cadre d'une espèce laisse dépasser le dessin (`overflow: visible`) pour ne pas couper l'adulte quand il saute. Au repos, tout tient dans le cadre (vérifié en e2e).
- `/demo/creature` ne montre qu'une espèce à la fois, et aucune à l'ouverture, pour rester fluide sur iPhone.
- Ajouter une espèce : une ligne dans `SPECIES`, un dossier de dessins avec les mesures de sa tête (`heads`), et un corps qui dessine les trois couches de la tenue (`outfit`).
- L'icône de l'app garde l'œuf d'origine.
