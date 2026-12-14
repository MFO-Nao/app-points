# 0018 · Don libre : nombre de points et motif écrits par le parent

- Statut : acceptée
- Date : 2026-12-12

## Contexte

Trois catégories à 10 points ne couvrent pas tous les bons comportements, et ne disent pas lesquels comptent le plus. Les parents veulent choisir le nombre de points et écrire pourquoi ils les donnent (US-22).

## Décision

- **Deux champs au lieu de trois boutons** : `GivePointsForm` demande le nombre de points, puis le motif. Les règles sont dans `src/domain/gift.ts` : un entier de 1 au maximum, un motif de 1 à 60 caractères sans espaces inutiles.
- **Un maximum par don**, `MAX_POINTS_PER_GIFT` (50) dans `game.ts` : il protège le rythme du jeu et évite qu'une faute de frappe (100 au lieu de 10) fasse grandir la créature d'un coup. C'est une valeur de jeu : l'app la vérifie, la base non. La base refuse zéro et les nombres négatifs, comme avant.
- **Colonne `reason` dans `point_events`**, vide pour les points donnés avant. Elle se lit et s'ajoute avec la même RLS que les points, et aucun droit ne permet de la modifier.
- **Catégorie `free` pour les nouveaux dons**, remplie par la base. `category_id` reste obligatoire : un téléphone qui n'a pas rechargé l'app continue de lire l'historique (il affiche « Autre ») et de donner des points par catégorie. La base exige un motif pour un don `free`.
- **Les anciennes catégories ne servent plus qu'à nommer les anciens points** (`PAST_CATEGORIES`). Ne pas retirer une ligne : l'historique afficherait « Autre ».
- **La feuille monte au-dessus du clavier** (`useAboveKeyboard`) : iOS dessine le clavier par-dessus la page sans la redimensionner, seul `visualViewport` dit ce qui reste visible. S'il ne reste pas assez de place (petit iPhone, onglet Safari, clavier emoji), les deux champs passent côte à côte pour que le bouton reste visible.

## Mise à jour (US-23) : un curseur pour le nombre de points

- Le champ du nombre de points devient un curseur (`PointsSlider`) : un `<input type="range">` natif, pour son glissement et son accessibilité (VoiceOver lit et change la valeur), dessiné en aplats. Pas de saisie libre, donc pas de nombre refusé.
- **Boutons « − » et « + »** de chaque côté : sur la largeur d'un iPhone, un point est bien plus étroit qu'un doigt.
- **Départ à `DEFAULT_POINTS_PER_GIFT`** (10) dans `game.ts` : la valeur des anciens dons.
- Quand le clavier laisse peu de place, la feuille se resserre en hauteur au lieu de mettre les champs côte à côte : le curseur a besoin de toute la largeur.
- La feuille ne se ferme que si le toucher a commencé sur le fond : un glissement qui finit hors de la feuille ne la ferme pas.

## Conséquences

- Un total peut valoir 1 : les textes accordent « point » et « pt » (`pointsText`).
- Donner des points demande plus de gestes qu'un seul toucher. Proposer les derniers motifs serait une story à part.
- Un motif peut contenir un prénom ou un détail de la vie de famille : il ne sort jamais de la famille (RLS) et n'est affiché que dans l'historique.
- Les e2e simulent l'effet du clavier sur `visualViewport`, pas le clavier d'iOS : à vérifier sur iPhone à chaque changement de la feuille.
