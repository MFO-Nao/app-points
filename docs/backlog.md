# Backlog MVP

Critères d'acceptation des user stories de la V1, utilisés par le subagent `qa-us`. Une story à la fois, dans l'ordre. Chaque critère d'acceptation doit être prouvé, de préférence par un test.

## Itération 0 · Socle

### US-00 Poser les garde-fous qualité

En tant que développeur, je veux une structure en couches, des tests et une intégration continue dès le départ, afin que le code reste propre en grandissant.

- Les dossiers src/domain, src/data, src/features et src/components existent, avec une règle ESLint qui interdit d'importer Supabase hors de src/data.
- Vitest et Playwright tournent avec un premier test chacun.
- GitHub Actions lance lint, types, tests et build à chaque pull request, et la fusion est bloquée en cas d'échec.
- Prettier et un hook pre-commit formatent le code automatiquement.
- Une première note docs/adr/0001-stack.md explique le choix de la stack.

### US-01 Initialiser le projet

En tant que développeur, je veux un projet Next.js, TypeScript et Tailwind déployé sur Vercel, afin d'avoir une URL de production dès le premier jour.

- Une page d'accueil « Bonjour » s'affiche sur l'URL Vercel.
- Lint et vérification des types passent sans erreur.
- Chaque push sur main déclenche un déploiement.

### US-02 Rendre l'app installable

En tant que parent, je veux ajouter l'app à l'écran d'accueil de mon iPhone, afin de la lancer comme une vraie app.

- Depuis Safari, « Sur l'écran d'accueil » affiche l'icône et le nom de l'app.
- L'app s'ouvre en plein écran, sans barre Safari.

## Itération 1 · La créature, en local

### US-03 Dessiner la créature

En tant qu'enfant, je veux voir ma créature à son stade actuel et dans ma couleur, afin de la reconnaître.

- Un composant Creature affiche les 5 stades et les 6 couleurs à partir de deux paramètres.
- Une page de démonstration montre toutes les combinaisons.

### US-04 Animer la créature

En tant qu'enfant, je veux que ma créature respire, cligne des yeux et saute quand je la touche, afin qu'elle paraisse vivante.

- Respiration et clignement tournent en continu au repos.
- Un toucher déclenche un saut et des cœurs ; l'œuf oscille au lieu de sauter.
- Les animations restent fluides sur iPhone.

### US-05 Donner des points en local

En tant que parent, je veux donner des points par catégorie et voir la créature évoluer, afin de valider la mécanique.

- La feuille « Donner des points » propose les 3 catégories de la configuration.
- La jauge progresse vers le seuil suivant.
- Au franchissement d'un seuil de stade, la créature change de stade.
- Les points sont gardés dans le stockage local du téléphone.

### US-06 Célébrer une évolution

En tant qu'enfant, je veux une célébration quand ma créature évolue, afin de vivre un moment fort.

- Une animation plein écran annonce le nouveau stade, puis se ferme au toucher.
- L'éclosion a sa propre animation : l'œuf se fissure, puis s'ouvre.

Fin d'itération : test de la créature avec les enfants.

## Itération 2 · Comptes, famille et synchronisation

### US-07 Se connecter

En tant que parent, je veux me connecter avec mon e-mail et un code à 6 chiffres, afin de ne pas gérer de mot de passe.

- Le code reçu par e-mail se saisit dans l'app installée.
- La session reste ouverte après fermeture de l'app.

### US-08 Créer ou rejoindre une famille

En tant que parent, je veux créer une famille ou en rejoindre une avec un code, afin que nous partagions les mêmes enfants.

- La création génère un code à 6 caractères affiché dans les réglages.
- Le second parent saisit ce code et voit les mêmes enfants.
- Un parent ne voit aucune donnée d'une autre famille (RLS testée).

### US-09 Créer un œuf

En tant qu'enfant, je veux choisir la couleur de mon œuf quand on le crée, afin que la créature soit vraiment la mienne.

- Le formulaire demande le prénom et propose 6 couleurs avec un aperçu de l'œuf.
- L'enfant apparaît sur l'accueil avec son œuf.

### US-10 Enregistrer les points

En tant que parent, je veux que chaque point soit enregistré en base, afin de ne rien perdre en changeant de téléphone.

- Chaque attribution crée une ligne point_events avec catégorie, points et parent.
- Le total, le stade et la jauge sont calculés à partir de la base.
- Le stockage local de l'itération 1 est supprimé.

### US-11 Synchroniser les deux téléphones

En tant que parent, je veux voir les points donnés par l'autre parent sans recharger, afin que nous ayons la même vision.

- Un point donné sur un iPhone apparaît sur l'autre en moins de 5 secondes, app ouverte.

### US-12 Consulter l'historique et annuler

En tant que parent, je veux voir l'historique d'un enfant et annuler une erreur récente, afin de corriger une mauvaise saisie.

- La liste affiche date, catégorie, points et parent, du plus récent au plus ancien.
- Un point de moins de 5 minutes peut être annulé ; au-delà, le bouton n'apparaît plus.

## Itération 3 · Accessoires

### US-13 Débloquer des accessoires

En tant qu'enfant, je veux gagner des accessoires en passant des paliers, afin d'avoir des récompenses entre deux évolutions.

- Les 6 accessoires se débloquent aux seuils de la configuration.
- Un déblocage déclenche une célébration avec l'accessoire.

### US-14 Habiller sa créature

En tant qu'enfant, je veux choisir les accessoires que porte ma créature, afin de la personnaliser.

- Les accessoires débloqués s'activent et se désactivent d'un toucher.
- Les accessoires verrouillés affichent leur seuil.
- Chaque accessoire est bien placé à chacun des stades où il est disponible.

## Itération 4 · Finitions

### US-15 Ajouter des sons

En tant qu'enfant, je veux entendre un petit son quand je touche ma créature ou qu'elle évolue, afin que ce soit plus vivant.

- Les sons sont libres de droits et désactivables dans les réglages.

### US-16 Soigner l'accueil

En tant que parent, je veux voir tous les enfants d'un coup d'œil, afin d'aller vite.

- Chaque carte montre la créature miniature, le stade et la jauge.

### US-17 Ajuster les seuils

En tant que parent, je veux modifier les seuils dans un seul fichier, afin de régler le rythme après deux semaines d'usage.

- Tous les seuils et points par catégorie viennent de src/config/game.ts.
- Changer une valeur ne demande aucune autre modification de code.

## Itération 5 · Améliorations

### US-18 Redessiner la créature

En tant qu'enfant, je veux une créature plus détaillée qui mûrit en grandissant, afin de sentir qu'elle évolue vraiment et pas seulement qu'elle grossit.

Référence visuelle : la maquette validée (version 4), à copier dans `docs/reference/creature-v2.html`. Inspiration : l'esprit de la première génération Pokémon, sans imiter aucun personnage existant. Public visé : un enfant de 7 ans.

Style :

- Chaque forme a un contour dans la teinte foncée de sa palette, façon sticker.
- Le volume est rendu en aplats, sans dégradé ni flou : une ombre en croissant en bas à droite, un reflet en haut à gauche, comme si la lumière venait d'en haut à gauche.
- Les seules couleurs sont les 3 teintes de la palette de l'enfant, plus des couleurs fixes : l'encre des yeux et de la bouche, le rose des joues et le blanc.
- Aucun petit détail illisible en miniature : pas de langue, pas de griffes, pas d'embout séparé au bout de la queue.

Stades :

| Stade  | Silhouette                              | Visage                                                  | Nouveautés                                                                                  |
| ------ | --------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Œuf    | Œuf plus pointu en haut                 | –                                                       | Frise en zigzag, taches, reflet                                                             |
| Bébé   | Boule ronde                             | Très grands yeux avec deux reflets, bouche ouverte      | Une mèche                                                                                   |
| Petit  | Boule un peu plus haute                 | Yeux un peu plus petits                                 | Oreilles pointues, bras, orteils, mèche double                                              |
| Grand  | Poire, avec une taille marquée          | Paupières qui donnent un air décidé mais sympa, un croc | Crinière en piques derrière la tête, rayures sur le front, ventre à écailles, queue effilée |
| Adulte | Tête et corps distincts, posture droite | Yeux en amande avec iris et sourcils, deux crocs        | Crinière en piques plus longue autour de la tête, qui descend le long du dos                |

Critères d'acceptation :

- Les 5 stades et l'œuf suivent la maquette validée, dans les 6 couleurs, et restent lisibles en miniature sur l'accueil.
- La créature mûrit d'un stade à l'autre : la silhouette s'allonge, les yeux passent de ronds à en amande, et la crinière apparaît au stade grand puis s'étoffe à l'adulte.
- La crinière est toujours derrière la créature, jamais devant : à l'adulte, elle dépasse autour de la tête et du dos jusqu'au-dessus des pieds.
- L'adulte n'a pas d'ailes.
- Quand l'éclosion approche, l'œuf montre une fissure en haut de la coquille :
  - elle apparaît à partir d'une part du chemin vers l'éclosion fixée dans `src/config/game.ts` (2/3 en V1, soit dès 20 points avec les seuils actuels) ;
  - elle est dérivée du total par une fonction pure de `src/domain`, testée, et n'est jamais stockée ;
  - elle se voit partout où l'œuf apparaît (accueil, écran de l'enfant), et l'œuf oscille toujours au toucher.
- Les animations existantes continuent de marcher à tous les stades, en n'animant que `transform` et `opacity` :
  - respiration et clignement des yeux, y compris les yeux en amande de l'adulte ;
  - saut et cœurs au toucher ;
  - oscillation de l'œuf ;
  - éclosion, avec le nouvel œuf qui se fend et le nouveau bébé qui en sort.
- Les 6 accessoires sont recalés à chaque stade sur les nouvelles silhouettes. Les chapeaux se posent entre les oreilles, devant la crinière.
- L'interface du composant ne change pas, à une exception près : `<Creature stage color accessories />` reçoit en plus l'indication que l'œuf est fissuré. Le libellé accessible le signale (« œuf qui va bientôt éclore »).
- Le stade, les accessoires et la fissure restent dérivés du total. Les valeurs de jeu existantes ne changent pas, la seule nouvelle valeur vit dans `game.ts`, et `npm run check:config` passe.
- La page `/demo/creature` montre toutes les combinaisons pour relire le nouveau visuel.
- Une note `docs/adr/0016-creature-v2.md` explique le style (contour, volume en aplats, maturité par stade), et `docs/adr/0003-creature-svg.md` y renvoie.

Hors périmètre : d'autres espèces, l'icône de l'app, de nouvelles animations.

## Itération 6 · Trois œufs, trois créatures

L'enfant choisit un type d'œuf et une couleur. Chaque type d'œuf cache une espèce différente : 3 œufs × 6 couleurs = 18 créatures possibles. Cette itération remplace les dessins de l'US-18, dont les stades grand et adulte n'ont pas plu (trop trapus, air fâché).

Référence visuelle validée, commune aux trois stories : `docs/reference/creature-v3.html`.

| Œuf        | À quoi on le reconnaît                                     | Espèce | Ce qui change en grandissant                                                         |
| ---------- | ---------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------ |
| Tigré      | Rond et clair, rayures sur les côtés, touffe de poils      | Félin  | Assis ; les oreilles s'allongent, le poitrail s'étoffe, la queue devient un panache  |
| À écailles | Haut et pointu, couvert d'écailles                         | Dragon | Debout, sans ailes ; les cornes et les oreilles en éventail poussent, queue à crêtes |
| Tacheté    | Dodu, pois clairs, base festonnée, deux feuilles au sommet | Faon   | Sur quatre pattes ; les pattes s'allongent, les bois se ramifient                    |

Règles communes :

- Les trois espèces suivent les mêmes règles du jeu : mêmes points, mêmes seuils, mêmes accessoires. Aucune n'est plus rare, plus rapide ou plus forte qu'une autre.
- La surprise est préservée : tant que l'œuf n'a pas éclos, l'app ne dit nulle part quelle espèce il cache, ni à l'écran, ni dans un libellé lu par VoiceOver.
- Les trois stories sont livrées dans l'ordre. Les US-19 et US-20 ne se voient que sur `/demo/creature` ; les familles découvrent le tout avec l'US-21, sans version intermédiaire à moitié finie.

### US-19 Dessiner les trois espèces

En tant qu'enfant, je veux des créatures fines, souriantes et très différentes les unes des autres, afin d'avoir envie de voir grandir la mienne.

Style (il complète celui de l'US-18, qui reste valable pour le contour, le volume en aplats et les couleurs) :

- Silhouettes élancées et contour plus fin qu'en V2.
- Visages toujours amicaux, à tous les stades : grands yeux brillants et sourire. Pas de sourcils froncés, de crocs ni de crinière en piques.
- La maturité se lit dans la silhouette et les attributs de l'espèce (panache, cornes, bois), pas dans un air sévère.

Critères d'acceptation :

- Les 3 espèces, aux 4 stades après l'œuf, et les 3 œufs suivent la maquette validée, dans les 6 couleurs.
- Chaque œuf se reconnaît à sa silhouette, sans s'appuyer sur la couleur, et reste lisible en miniature.
- D'un stade à l'autre, chaque espèce s'allonge et ses attributs se développent. L'adulte tient entier dans le cadre, sans être coupé.
- La liste des espèces (identifiant, nom de l'espèce, nom de l'œuf) vit dans `src/config/game.ts`. Les dessins restent dans les composants, comme pour les stades. Une espèce sans dessin est une erreur de types.
- Le composant `Creature` reçoit l'espèce en plus du stade et de la couleur.
- La fissure garde la règle de l'US-18 (`isAboutToHatch`, `EGG_CRACK_RATIO`) et se voit nettement sur les 3 œufs, y compris sur les écailles.
- Les animations marchent pour les 3 espèces, en n'animant que `transform` et `opacity`, et respectent « Réduire les animations » :
  - respiration et clignement des yeux ;
  - saut et cœurs au toucher ;
  - oscillation de l'œuf, fissuré ou non ;
  - éclosion : chaque œuf se fend et laisse sortir le bébé de son espèce.
- Le libellé accessible nomme l'œuf avant l'éclosion (« œuf tigré »), et l'espèce seulement après (« félin »).
- `/demo/creature` montre les 3 espèces à tous les stades dans les 6 couleurs, les œufs fissurés et les 3 éclosions.
- Le reste de l'app ne change pas encore : l'accueil, l'écran de l'enfant et les célébrations gardent la créature V2.
- Une note `docs/adr/0017-species.md` explique le choix des trois espèces et l'organisation des dessins. L'ADR 0016 y renvoie.
- `CLAUDE.md` retire « espèces multiples » de la liste hors V1 et désigne la nouvelle maquette comme référence.

Hors périmètre : les accessoires (US-20), le choix de l'œuf (US-21), l'icône de l'app.

### US-20 Habiller les trois espèces

En tant qu'enfant, je veux que mes accessoires aillent bien à ma créature, quelle que soit son espèce, afin de l'habiller comme j'en ai envie.

- Les 6 accessoires sont placés pour chaque espèce et chaque stade après l'œuf, soit 12 silhouettes.
- Les lunettes sont sur les yeux, l'écharpe au cou, le nœud et la fleur de part et d'autre de la tête.
- Le bonnet et la couronne se posent sur la tête, entre les oreilles, les cornes ou les bois, qui restent visibles.
- Aucun accessoire ne cache les yeux ou la bouche, et aucun n'est coupé par le cadre, même sur l'adulte en tenue complète.
- Les accessoires suivent la créature quand elle respire et quand elle saute.
- Les règles ne changent pas : mêmes seuils, un seul chapeau à la fois, un œuf ne porte rien.
- Un placement manquant pour une espèce ou un stade est une erreur de types.
- `/demo/creature` montre, par espèce et par stade, chaque accessoire seul et les deux tenues complètes (avec bonnet, avec couronne).

Hors périmètre : de nouveaux accessoires, des accessoires propres à une espèce.

### US-21 Choisir son œuf

En tant qu'enfant, je veux choisir mon œuf et sa couleur, puis découvrir à l'éclosion qui s'y cache, afin que ma créature soit vraiment la mienne.

Choix :

- L'écran « Nouvel œuf » demande le prénom, un œuf parmi les 3, puis une couleur parmi les 6. L'aperçu en grand montre aussitôt l'œuf choisi dans la couleur choisie.
- Les 3 œufs proposés sont dessinés dans la couleur choisie. Ils se touchent d'une main (44 px minimum), et l'œuf choisi se voit sans s'appuyer sur la couleur seule.
- L'écran ne dit pas quelle créature sort de quel œuf. Les libellés lus par VoiceOver sont « Œuf tigré », « Œuf à écailles » et « Œuf tacheté ».
- Le choix est définitif, comme la couleur : aucun écran ne permet de le changer, et la base refuse sa modification.
- Deux enfants peuvent choisir le même œuf et la même couleur.

Découverte :

- L'accueil, l'écran de l'enfant, sa garde-robe et les célébrations montrent l'espèce de chaque enfant, sur les téléphones des deux parents.
- À l'éclosion, la célébration montre le bon œuf qui se fend et le bon bébé, et annonce l'espèce : « C'est un félin ! », « C'est un dragon ! » ou « C'est un faon ! ».

Données :

- L'espèce est enregistrée avec l'enfant, dans la table `children`, par une nouvelle migration. Le stade, les accessoires débloqués et la fissure restent dérivés du total, jamais stockés.
- La base n'exige qu'un identifiant bien formé. L'app vérifie qu'il fait partie des espèces de `game.ts`, comme pour les couleurs.
- Un enfant déjà enregistré reçoit le dragon et garde ses points et sa tenue. Cette valeur par défaut permet aussi à une version de l'app pas encore rechargée de continuer à créer des enfants.
- Les règles RLS sont inchangées : un parent ne voit et n'ajoute que les enfants de sa famille. Les tests sur PGlite couvrent l'ajout avec une espèce, la valeur par défaut et le refus de modification.

Nettoyage et qualité :

- Les dessins de la V2 qui ne servent plus sont supprimés.
- Un test e2e suit le parcours complet pour chaque espèce : choisir l'œuf, le retrouver sur l'accueil, éclore, voir la bonne créature. Les seuils viennent de `game.ts`, et `npm run check:config` passe.
- `docs/adr/0008-children.md`, `docs/adr/0017-species.md` et `CLAUDE.md` décrivent l'espèce enregistrée.

Hors périmètre : changer d'œuf, avoir plusieurs créatures par enfant, œufs rares ou à débloquer, choisir un nom pour la créature.

## Itération 7 · Des points sur mesure

### US-22 Donner des points librement

En tant que parent, je veux choisir le nombre de points et écrire pourquoi je les donne, afin de récompenser tous les bons comportements à leur juste valeur.

Donner des points :

- La feuille « Donner des points » remplace les 3 propositions par deux champs, « Nombre de points » puis « Motif », et un bouton « Donner ».
- Le nombre est un entier de 1 à 50. Le clavier numérique de l'iPhone s'ouvre sur ce champ.
- Le motif est obligatoire : 1 à 60 caractères, sans espaces inutiles autour.
- Les deux champs sont vides à chaque ouverture.
- Une saisie incorrecte affiche un message clair sous le champ concerné, et rien n'est enregistré.
- Pendant l'envoi, le bouton est désactivé : un double toucher ne compte qu'une fois.
- Si l'envoi échoue, la saisie reste en place et le parent peut réessayer.
- Les champs et le bouton restent visibles quand le clavier est ouvert.

Après le don :

- La créature réagit et les célébrations se déclenchent comme avant, sur les deux téléphones.
- Si un don franchit plusieurs paliers, l'éclosion, le stade atteint et les accessoires sont fêtés l'un après l'autre.

Historique :

- Chaque ligne affiche le motif écrit par le parent, en entier, avec les points, la date et qui les a donnés.
- Les points déjà donnés gardent leur ancien libellé, par exemple « Ranger sa chambre ».
- L'annulation sous 5 minutes ne change pas.

Règles et données :

- Les points ne baissent toujours jamais : zéro, les nombres négatifs et les décimales sont refusés par l'app et par la base.
- Le maximum de 50 est une valeur de jeu, réglable dans `game.ts`.
- Le motif est enregistré avec les points. Seuls les parents de la famille peuvent le lire, et il ne se modifie pas après coup.
- Les totaux ne changent pas. Un téléphone qui n'a pas encore rechargé l'app continue de donner des points et de lire l'historique.

Qualité :

- Un test e2e suit le parcours complet : saisir, valider, voir le total monter, retrouver le motif dans l'historique, annuler.
- `npm run check:config` passe avec un autre maximum.

Hors périmètre : motifs favoris ou suggérés, modification d'un don, retrait de points, dons à plusieurs enfants à la fois.

### US-23 Choisir les points avec un curseur

En tant que parent, je veux faire glisser un curseur pour choisir le nombre de points, afin de donner des points d'une seule main, sans clavier.

Le curseur :

- Il remplace le champ « Nombre de points » de l'US-22. Le motif et le bouton « Donner » ne changent pas.
- Il va de 1 à 50, de gauche à droite, un point à la fois.
- Le nombre choisi s'affiche en grand au-dessus et change pendant le glissement : « 12 points ».
- Il démarre à 10 à chaque ouverture, la valeur des anciens dons.
- Un bouton « − » et un bouton « + », de chaque côté, changent le nombre d'un point.
- La poignée et les boutons font au moins 44 px. Glisser le curseur ne fait pas défiler la page et ne ferme pas la feuille.
- VoiceOver lit « Nombre de points, 12 points » et permet de changer la valeur.

Ce qui ne change pas :

- Le motif reste obligatoire, de 1 à 60 caractères.
- Si l'envoi échoue, le nombre et le motif restent en place.
- Le curseur et « Donner » restent visibles quand le clavier est ouvert pour le motif.
- Les célébrations, l'historique et l'annulation sous 5 minutes fonctionnent comme avant.

Règles et qualité :

- Le maximum (50) et la valeur de départ (10) se règlent dans `game.ts`.
- Un test e2e suit le parcours complet : glisser, ajuster, donner, retrouver les points dans l'historique, annuler.
- Aucun changement dans la base de données, aucune nouvelle dépendance.

Hors périmètre : écrire le nombre au clavier, régler un maximum différent par enfant.

## Itération 8 · Maîtriser ses données

### US-24 Remettre à zéro

En tant que parent, je veux tout remettre à zéro, afin de recommencer le jeu avec de nouveaux œufs.

L'écran :

- Les réglages ont une partie « Données » avec « Remettre à zéro », qui ouvre un écran à part.
- L'écran dit ce qui sera effacé (tous les enfants de la famille, nommés, leurs points et leurs accessoires), ce qui reste (le compte et la famille) et que c'est définitif.
- S'il y a un autre parent, l'écran prévient qu'il perdra aussi les enfants et leurs points.
- Pour confirmer, il faut écrire « EFFACER », en majuscules ou non. Sans ce mot, rien n'est envoyé et un message l'explique.
- Pendant l'envoi, le bouton est désactivé. Si l'envoi échoue, un message le dit et on peut réessayer.
- Sans enfant dans la famille, l'écran dit qu'il n'y a rien à effacer.

Après la remise à zéro :

- L'écran le confirme. L'accueil propose d'ajouter un premier enfant.
- Le compte, la famille, son code et l'autre parent ne changent pas.
- L'autre téléphone, app ouverte, ne montre plus les enfants effacés, sans passer par des créatures revenues à l'état d'œuf. Si aucun enfant n'avait de points, ils disparaissent au retour de l'app au premier plan.

Règles et données :

- La remise à zéro concerne toute la famille, jamais un seul enfant : elle ne peut pas servir de punition.
- Les données sont supprimées de la base, pas masquées. Un parent ne peut effacer que sa famille, et seulement tout à la fois : aucun droit ne permet de supprimer un enfant seul.

Hors périmètre : effacer un seul enfant, récupérer des données effacées, demander l'accord de l'autre parent.

### US-25 Supprimer son compte et ses données

En tant que parent, je veux supprimer mon compte et mes données, afin que l'app ne garde plus rien sur moi.

L'écran :

- Dans « Données », « Supprimer mon compte » ouvre un écran à part.
- Parent seul dans la famille : l'écran dit que son compte, la famille, les enfants et leurs points seront supprimés.
- Avec un autre parent : l'écran dit que les enfants et leurs points restent à l'autre parent, et qu'il faut d'abord remettre à zéro pour tout effacer.
- L'écran dit que c'est immédiat et définitif. Pour confirmer, il faut écrire « SUPPRIMER », en majuscules ou non.
- Pendant l'envoi, le bouton est désactivé. Si l'envoi échoue, un message le dit et on peut réessayer, même si la première demande avait abouti.

Après la suppression :

- L'app revient à l'écran de connexion et confirme la suppression. Après un rechargement, le parent n'est plus connecté.
- L'adresse e-mail, le compte et ses connexions sont supprimés de la base tout de suite, sans demande à traiter à la main.
- Dans l'historique de l'autre parent, les points donnés par le parent supprimé restent, avec « Un parent ».
- L'autre parent garde le code de la famille, qui peut servir à un nouveau parent.
- La même adresse e-mail peut recréer un compte, vide.

Règles et données :

- Un parent ne peut supprimer que son propre compte.
- Si les deux parents suppriment leur compte, il ne reste rien de la famille, même s'ils le font en même temps.

Hors périmètre : exporter ses données, retirer l'autre parent, délai pour changer d'avis, supprimer un compte sans famille (en créer une donne accès aux réglages).

## Itération 9 · Une vraie garde-robe

### US-26 Choisir par poste

En tant qu'enfant, je veux choisir un accessoire pour chaque partie de ma créature, afin de composer ma tenue.

Les postes :

- Il y a 4 postes : Tête, Yeux, Cou, Front. Chaque accessoire appartient à un seul poste.
- La créature porte au plus un accessoire par poste. En choisir un autre remplace le premier ; toucher celui qu'elle porte le retire.
- Les accessoires de postes différents se portent ensemble.
- Tête : Bonnet, Couronne. Yeux : Lunettes rondes. Cou : Écharpe. Front : Nœud, Fleur. Les objets du front se posent au même endroit, sur le côté du front, pour rester visibles sous un chapeau.

La garde-robe :

- Seuls les accessoires débloqués apparaissent. Rien n'est grisé, et aucun seuil n'est affiché.
- Un poste sans accessoire débloqué n'apparaît pas. Sans aucun accessoire débloqué, la partie « Accessoires » n'apparaît pas.
- Un seul poste est ouvert à la fois, choisi par des boutons de 44 px minimum : la créature reste proche de ce qu'on choisit.
- La garde-robe s'ouvre sur le poste du dernier accessoire débloqué, et y revient quand un nouveau se débloque.

Règles et données :

- Les seuils ne changent pas. Un accessoire reverrouillé par une annulation disparaît de la garde-robe et n'est plus porté, mais reste choisi.
- Une tenue enregistrée avec le Nœud et la Fleur garde le dernier choisi des deux. Aucun changement dans la base.
- Les postes viennent de `game.ts`, et `npm run check:config` passe.

Hors périmètre : nouveaux objets (US-27), enregistrer plusieurs tenues, changer la couleur d'un accessoire.

### US-27 De nouveaux accessoires

En tant qu'enfant, je veux plus d'objets à gagner pour chaque poste, afin d'avoir un vrai choix.

Les objets :

- Chaque poste a 4 objets, soit 16 en tout, dont 10 nouveaux :
  - Tête : Casquette, Bonnet, Chapeau magique, Couronne.
  - Yeux : Lunettes rondes, Lunettes de soleil, Lunettes cœur, Masque de héros.
  - Cou : Nœud papillon, Foulard, Écharpe, Médaille.
  - Front : Nœud, Fleur, Coccinelle, Étoile.
- Les seuils sont dans le tableau de référence ci-dessous. Ceux des 6 objets existants ne changent pas.
- Le premier objet de chaque poste arrive avant le stade Petit. Trois objets se gagnent après le stade Adulte.

Le dessin :

- Même style que les objets actuels : formes rondes, aplats de couleur, sans dégradé, rien qui imite un personnage existant.
- Chaque objet va aux 3 espèces, aux 4 stades après l'œuf. Il ne cache ni la bouche, ni les yeux (sauf ceux du poste Yeux), n'est pas coupé par le cadre, et laisse voir les oreilles, les cornes et les bois.
- Les yeux restent visibles à travers le Masque de héros.
- La page `/demo/creature` montre chaque objet, et des tenues complètes.

Règles et données :

- Les objets dont le seuil est déjà dépassé apparaissent directement dans la garde-robe, sans célébration.
- Chaque nouveau déblocage est célébré comme les autres.
- Aucun changement dans la base. Les valeurs viennent de `game.ts`, et `npm run check:config` passe.

Hors périmètre : objets propres à une espèce, boutique, objets de saison.

## Itération 10 · Sécurité

Réglages faits par un parent dans les tableaux de bord, hors code, avant cette itération : inscriptions fermées dans Supabase une fois les deux comptes créés, code de connexion valable 10 minutes, double authentification sur GitHub, Vercel et Supabase.

### US-28 Durcir le navigateur et les dépendances

En tant que parent, je veux que l'app limite ce qu'une page piégée ou une dépendance compromise pourrait faire, afin de protéger la session et les données de ma famille.

Les en-têtes :

- Toutes les pages et routes de l'app (icônes et manifeste compris) envoient :
  - une politique de contenu (`Content-Security-Policy`) qui n'autorise les connexions qu'à l'app elle-même et au projet Supabase (HTTPS et WebSocket pour Realtime), interdit les objets et les formulaires vers d'autres sites, et interdit d'afficher l'app dans un cadre (`frame-ancestors 'none'`) ;
  - `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` ;
  - `Permissions-Policy` qui refuse caméra, micro, position et paiement.
- L'adresse du projet Supabase vient de la configuration (`NEXT_PUBLIC_SUPABASE_URL`), jamais écrite en dur.
- Rien ne change à l'écran : connexion par code, dons, Realtime, sons, célébrations, icônes et installation sur iPhone marchent comme avant, sans erreur de politique dans la console. Les tests e2e le vérifient.
- Si une politique doit rester permissive (par exemple pour les scripts de Next.js), l'ADR dit pourquoi et ce que cela laisse ouvert.

Les dépendances :

- Dependabot propose chaque semaine les mises à jour de sécurité des paquets npm et des actions GitHub. Chaque proposition passe par la CI comme une pull request normale, sans fusion automatique.

Règles et données :

- Aucun changement dans la base, aucune nouvelle dépendance.
- Une ADR décrit les en-têtes, les réglages faits dans les tableaux de bord, et comment vérifier les en-têtes en production.

Hors périmètre : CAPTCHA (inutile tant que les inscriptions sont fermées), garder la session ailleurs que dans le stockage local.

### US-29 Limiter les abus en base

En tant que parent, je veux que la base refuse les usages anormaux, afin qu'un inconnu ne puisse pas deviner le code de ma famille ni remplir la base.

Rejoindre une famille :

- Un compte qui se trompe de code 10 fois en une heure ne peut plus essayer avant la fin de l'heure. Les essais réussis ne comptent pas.
- L'écran « J'ai un code » dit alors : « Trop d'essais. Réessaie dans une heure. » Les autres messages ne changent pas.
- Les essais sont comptés par la base, pas par le téléphone : réinstaller l'app ou changer de téléphone ne remet pas le compteur à zéro.
- Le parent ne lit ni n'écrit ce compteur. Les essais de plus d'un jour sont effacés, et ceux d'un compte supprimé partent avec lui.

Limites techniques :

- Une famille a au plus 20 enfants. Au-delà, l'ajout est refusé et l'écran « Nouvel œuf » le dit.
- Un don vaut au plus 1 000 points en base, pour qu'un appel direct à l'API ne puisse pas faire déborder le total d'un enfant. Cette limite technique n'est pas une valeur de jeu : un test vérifie que `MAX_POINTS_PER_GIFT` de `game.ts` reste en dessous, et `npm run check:config` passe.
- Les familles existantes, leurs enfants et leurs points ne changent pas.

Règles et données :

- Une migration ajoute la table des essais (RLS activée, aucun droit pour les parents), le compteur dans `join_family` et les deux contraintes. Les tests PGlite couvrent chaque règle.
- La migration est appliquée en production seulement avec l'accord explicite d'un parent.

Hors périmètre : limite du nombre de dons par jour, bloquer une adresse IP, changer le code d'une famille.

## Itération 11 · Maintenabilité

Issue de l'audit de dette technique du 2026-12-16. Aucune de ces stories ne change ce que voient les parents et les enfants : l'app, ses écrans et ses règles de jeu restent identiques, et tous les tests existants passent sans changer ce qu'ils vérifient. Aucune nouvelle dépendance.

### US-30 Accélérer la CI

En tant que développeur, je veux une CI deux fois plus rapide, afin de fusionner sans attendre 11 minutes à chaque pull request.

Mesure de départ (CI de `main`, 2026-12-15) : environ 11 minutes en une seule tâche, dont 130 s de tests unitaires, 159 s de tests e2e et 266 s de `check:config`.

Les tests de la base :

- Les tests `supabase/tests` ne rejouent plus toutes les migrations pour chaque test. La base est construite une fois par fichier et par mode de droits, puis vidée avant chaque test (`truncate … restart identity`). Les tests de migration partielle partent d'une copie d'une image de la base (`dumpDataDir` / `loadDataDir` de PGlite).
- Chaque test part toujours d'une base vierge : aucun test ne dépend d'un autre.
- `npm test` passe sous 45 s sur la CI. Le délai de 30 s ajouté en US-28 (`hookTimeout`) redevient inutile et est retiré.

La CI :

- Les contrôles tournent dans des tâches parallèles : qualité (format, lint, types, build), tests unitaires, tests e2e, `check:config`.
- La fusion reste bloquée si une seule tâche échoue : une tâche finale, sous le nom que la protection de `main` exige déjà (« Lint, types, tests, build »), attend toutes les autres. La protection de `main` n'a pas à changer.
- La CI d'une pull request dure moins de 6 minutes du début à la fin.

Hors périmètre : changer d'outil de test, payer des machines plus rapides, réduire le nombre de tests.

### US-31 Stabiliser les tests e2e

En tant que développeur, je veux des tests e2e qui passent du premier coup, afin qu'un échec signale toujours un vrai problème.

Constat : la CI relance deux fois un test raté, ce qui masque les tests instables. Ont été vus instables en décembre 2026 : `reset` (« a failure is explained… », « the screen starts afresh… »), `delete-account` (« nothing is deleted without the word »), `children` (« … offers to try again », « the home page offers to try again… »), `species-demo`, `sync` et `wardrobe`.

- La cause de chaque test instable est trouvée et corrigée dans le test, ou dans l'app si c'est elle qui est en tort. Pas de délai d'attente fixe ajouté (`waitForTimeout`), pas de test supprimé ni désactivé.
- La CI signale tout test qui n'a réussi qu'au nouvel essai : le rapport le liste, et la tâche échoue (`failOnFlakyTests`). Les nouveaux essais restent permis en local.
- La suite complète passe 5 fois de suite sans aucun nouvel essai, en CI comme en local (`CI=1`, build de production).
- `npm run check:config` lancé sans `CI=1` utilise lui aussi le build de production, car le serveur de développement est trop lent pour les 10 workers.

Hors périmètre : nouveaux tests de fonctionnalités, changer de navigateur de test.

### US-32 Unifier la couche données

En tant que développeur, je veux que les dépôts de `src/data` gèrent les erreurs de la même façon, afin d'ajouter une requête sans recopier la gestion des pannes.

Constat : chaque dépôt a son type de résultat (`FamilyResult`, `ChildrenResult`, `PointsResult`…) et sa fonction `failureOf`, et recopie le même `try … catch` (une vingtaine de fois). Chaque écran recopie aussi les messages « Pas de connexion » et « Un problème est survenu ».

Le code :

- Un seul type `Result<T, F>` et un seul assistant de requête dans `src/data`. Il gère l'erreur réseau (statut 0 ou exception), l'erreur serveur, et la traduction des messages levés par les fonctions SQL en échecs connus de l'écran.
- Les messages « réseau » et « inconnu » sont écrits une seule fois. Les messages propres à un écran restent à côté de lui.
- Un test vérifie que chaque message d'erreur attendu par un dépôt (`family_full`, `too_many_attempts`, `too_many_children`…) est bien levé par une migration de `supabase/migrations`, et l'inverse. Un message renommé d'un seul côté fait échouer le test.

Code hérité retiré :

- `legacyLocalPoints` : les points gardés sur le téléphone avant US-10 ont déjà été effacés des deux iPhones.
- La traduction de `family_not_found`, que la base ne lève plus depuis la migration de l'US-29.
- Les noms des catégories de la V1 restent, car l'historique des anciens points les affiche.

Règles et données :

- Les messages affichés et le comportement en cas de panne ne changent pas : les tests e2e existants le prouvent.
- La couverture de `src/data` ne baisse pas.

Hors périmètre : changer de client Supabase, générer les types de la base.

### US-33 Sortir la synchronisation des composants

En tant que développeur, je veux tester la synchronisation des enfants et des points sans navigateur, afin de pouvoir la modifier sans crainte.

Constat : `PointsProvider` et `ChildrenProvider` contiennent la logique la plus délicate de l'app : l'ordre des lectures, les réponses périmées, les sauvegardes de tenue enchaînées, Realtime, le retour au premier plan, et les nouveaux essais après une panne. Elle n'est testée que par les tests e2e, et trois règles ESLint y sont désactivées (`set-state-in-effect`).

- Cette logique part dans des modules TypeScript sans React (par exemple `createPointsStore`, `createChildrenStore`), qui reçoivent les dépôts et l'horloge en paramètres.
- Les providers React ne font plus que relier ces modules à l'interface.
- Des tests unitaires avec une horloge simulée couvrent chaque cas décrit dans les commentaires actuels :
  - une réponse ancienne n'efface pas des points plus récents ;
  - des changements en rafale entraînent une seule lecture ;
  - après une remise à zéro sur l'autre téléphone, les enfants sont relus avant les totaux ;
  - une lecture en arrière-plan qui échoue garde l'affichage ;
  - les tenues sont enregistrées dans l'ordre des touches.
- Ces modules sont couverts à 100 %, comme `src/domain`.
- Les désactivations `set-state-in-effect` disparaissent, ou chacune restante est justifiée par un commentaire.

Hors périmètre : bibliothèque de gestion d'état, changer le comportement de la synchronisation.

### US-34 Rendre `check:config` autonome

En tant que développeur, je veux que la vérification des valeurs de jeu se maintienne seule, afin d'ajouter un accessoire ou un stade sans toucher au script.

Constat : `scripts/check-config.mjs` contient une liste de 16 seuils de remplacement, à mettre à jour à la main à chaque accessoire ajouté. Il réécrit `game.ts` sur place, à l'aide d'expressions régulières que l'US-26 a déjà cassées (`satisfies`). Et il laisse un build compilé avec les valeurs de test.

- Les valeurs de remplacement sont calculées à partir de celles de `game.ts` : même nombre d'entrées, ordre gardé, toutes différentes des valeurs réelles. Ajouter ou retirer un accessoire ou un stade ne demande aucun changement du script.
- Si le format de `game.ts` empêche le remplacement, le script échoue avec un message clair, avant de lancer les tests.
- `game.ts` est remis en place même si le script est interrompu. Le hook pre-commit refuse un `game.ts` qui contient encore les valeurs de test.
- À la fin, le build de production est refait avec les vraies valeurs, ou supprimé.
- Le script garde la même preuve qu'aujourd'hui : types, tests unitaires et tests e2e passent avec d'autres valeurs.

Hors périmètre : changer les vraies valeurs du jeu, rendre le jeu réglable sans nouveau déploiement.

### US-35 Alléger CLAUDE.md

En tant que développeur, je veux un CLAUDE.md court, afin que les règles importantes ne se perdent pas dans le détail des fonctionnalités.

Constat : CLAUDE.md pèse 14 Ko et grossit à chaque story. Les paragraphes Créature, Enfants, Points… répètent les ADR, et risquent de les contredire avec le temps.

- CLAUDE.md garde : le produit, les règles du jeu, la stack, les commandes, la structure, les conventions, le design et la façon de travailler.
- Le détail de chaque fonctionnalité est remplacé par une ligne qui renvoie à son ADR. Une information présente seulement dans CLAUDE.md est d'abord ajoutée à l'ADR concerné.
- CLAUDE.md fait moins de 7 Ko. Aucune règle n'est perdue, ce qui se vérifie en comparant les deux versions.
- Un index des ADR (`docs/adr/README.md`) liste chaque décision en une ligne.

Hors périmètre : réécrire les ADR, changer les règles.

## Itération 12 · Missions

Le parent lance une mission à un enfant : une action, un délai et des points promis. La créature la présente dans une bulle de pensée, entourée d'un anneau de temps. Quand l'enfant a fini, il touche « Mission accomplie » : la bulle éclate en confettis, la créature danse, et les points arrivent.

Règles de la fonctionnalité :

- Une mission ne retire jamais de points. Si le temps passe, elle s'éteint, sans pénalité.
- Le toucher de l'enfant sur le téléphone du parent suffit à valider. Le parent garde l'annulation sous 5 minutes, comme pour un don.
- Les durées proposées, le maximum de missions en cours et les points d'une mission sont des valeurs de jeu, dans `game.ts`.
- CLAUDE.md classe les missions hors V1 : la règle y est mise à jour, avec un ADR, dès la première story.

### US-36 Lancer une mission

En tant que parent, je veux donner une mission à mon enfant, avec un délai et des points à gagner, afin de l'encourager à la faire.

Lancer :

- Sur la page d'un enfant, un bouton « Lancer une mission » ouvre une feuille avec trois champs : « Mission », « Temps » et « Points », puis un bouton « Lancer ».
- La mission est un texte obligatoire de 1 à 60 caractères, sans espaces inutiles autour.
- Le temps se choisit parmi des durées toutes prêtes, par exemple 30 minutes, 1 heure, 1 jour, 3 jours et 1 semaine, lues dans `game.ts`.
- Les points se choisissent comme pour un don : de 1 au maximum d'un don de `game.ts`.
- Une saisie incorrecte affiche un message clair sous le champ concerné, et rien n'est enregistré. Pendant l'envoi, le bouton est désactivé ; si l'envoi échoue, la saisie reste en place.
- Un enfant a au plus 3 missions en cours, maximum lu dans `game.ts`. Au-delà, le bouton « Lancer une mission » explique pourquoi il est indisponible.

Afficher :

- La créature présente la mission la plus proche de sa fin dans une bulle de pensée : le texte, les points promis et le temps restant.
- Un anneau autour de la bulle se vide à mesure que le temps passe. Le temps restant s'écrit simplement : « encore 2 j 5 h », « encore 3 h 12 », « encore 8 min ».
- Les autres missions en cours se voient sous la créature, plus petites. En toucher une la fait passer dans la bulle.
- L'œuf peut aussi avoir des missions : la bulle part de l'œuf. VoiceOver lit la mission, les points et le temps, jamais l'espèce avant l'éclosion.
- Sur l'accueil, la carte de l'enfant indique le nombre de missions en cours.
- Le parent peut retirer une mission en cours, après confirmation. Aucun point ne bouge.

Synchronisation et données :

- Une mission lancée ou retirée apparaît sur le téléphone de l'autre parent sans recharger.
- Les missions sont enregistrées en base avec RLS : seuls les parents de la famille les lisent et les écrivent. La base refuse un texte vide ou trop long, des points hors limites et une fin dans le passé.
- La remise à zéro et la suppression du dernier compte effacent aussi les missions.
- Le temps restant se calcule à partir de l'heure de fin enregistrée, dans une fonction pure de `src/domain`.

Qualité :

- Un test e2e lance une mission, la retrouve dans la bulle sur un second téléphone, puis la retire.
- `npm run check:config` passe avec d'autres durées, un autre maximum de missions et un autre maximum de points.

Hors périmètre : missions répétées chaque jour, missions pour plusieurs enfants à la fois, modification d'une mission lancée, heure de fin choisie librement.

### US-37 Accomplir une mission

En tant qu'enfant, je veux toucher « Mission accomplie » et voir une belle animation, afin d'être fier de ce que j'ai fait.

- La bulle d'une mission en cours porte un bouton « Mission accomplie », grand et facile à toucher.
- Au toucher, la bulle éclate en confettis, la créature danse, puis les points promis s'ajoutent au total. L'œuf, lui, oscille de joie.
- Les célébrations habituelles suivent : éclosion, nouveau stade, nouvel accessoire, l'une après l'autre, sur les deux téléphones.
- Un son de réussite accompagne l'animation, si les sons sont activés.
- La mission passe à « Accomplie » et quitte les missions en cours. La mission suivante, s'il y en a une, prend place dans la bulle.
- Les points apparaissent dans l'historique avec le texte de la mission, par exemple « Mission : ranger ta chambre ».
- Le parent peut annuler ces points sous 5 minutes depuis l'historique, comme un don. La mission redevient alors en cours si son temps n'est pas passé, sinon expirée.
- Un double toucher ne compte qu'une fois : une mission ne rapporte ses points qu'une seule fois, ce que la base garantit aussi.
- Si l'envoi échoue, la mission reste en cours et un message propose de réessayer.
- Les animations n'utilisent que `transform` et `opacity`, et restent fluides sur iPhone. Avec « Réduire les animations », l'animation est remplacée par un simple fondu.

Qualité :

- Un test e2e accomplit une mission, voit le total monter de la valeur promise et retrouve la ligne dans l'historique, puis l'annule.
- Les points d'une mission passent par les mêmes règles que les dons : jamais négatifs, jamais au-dessus du maximum de la base.

Hors périmètre : validation par le parent avant les points, bonus pour une mission finie en avance.

### US-38 Laisser passer le temps

En tant que parent, je veux qu'une mission non faite s'arrête toute seule, sans punir mon enfant, afin de pouvoir la proposer de nouveau.

- À la fin du temps, la bulle se dégonfle doucement et affiche « Le temps est passé ». Le bouton « Mission accomplie » disparaît.
- Aucun point n'est donné ni retiré. Le mot « échec » n'apparaît nulle part.
- La mission expirée reste visible jusqu'à ce qu'un parent la ferme ou la relance. Elle ne compte plus dans le maximum de missions en cours.
- Un bouton « Relancer » la propose de nouveau, avec le même texte, le même temps et les mêmes points, si le maximum de missions en cours le permet.
- Une mission expire même si aucun téléphone n'est ouvert à ce moment-là : l'état se déduit de l'heure de fin, jamais d'une tâche planifiée.
- Une mission expirée ne peut plus être accomplie, même depuis un téléphone qui n'a pas encore vu l'heure passer : la base refuse.
- Les deux téléphones affichent le même état à la même heure.

Qualité :

- Des tests du domaine couvrent les états « en cours », « accomplie » et « expirée » autour de l'heure de fin.
- Un test e2e avance l'horloge, voit la mission expirer, puis la relance.

Hors périmètre : liste complète des missions passées, statistiques de réussite, rappels ou notifications.

## Itération 13 · Prendre soin de sa créature

L'enfant s'occupe de sa créature au quotidien : il la nourrit, nettoie ses petits cacas et la met au lit. Ces soins ne touchent jamais aux points : ils font vivre la créature entre deux bons comportements. Maquette : `docs/reference/soins-v2.html`.

Règles de la fonctionnalité :

- Les soins ne retirent jamais de points et n'ont aucune jauge qui baisse (depuis l'US-43, nourrir et nettoyer rapportent 1 point). Une créature jamais nourrie, pas nettoyée ou jamais couchée ne devient ni triste, ni malade : elle attend, toujours souriante (même esprit que l'ADR 0027).
- L'œuf n'a aucun soin : ni « Nourrir », ni « Dormir », ni caca. La rangée de soins apparaît à l'éclosion.
- Les délais (temps de digestion, repas suivant possible) et le nombre de cacas à l'écran sont des valeurs de jeu, dans `game.ts`.
- Les soins se voient sur les deux téléphones : repas, cacas et sommeil sont enregistrés en base, avec RLS, et effacés par la remise à zéro et la suppression du dernier compte.
- Les animations n'utilisent que `transform` et `opacity`. Avec « Réduire les animations », elles deviennent de simples fondus.
- Un nouvel ADR décrit les soins, et CLAUDE.md y renvoie en une ligne.

### US-39 Nourrir sa créature

En tant qu'enfant, je veux donner à manger à ma créature et la voir se régaler, afin de m'en occuper.

- Sous la créature, une rangée de soins propose « Nourrir » et « Dormir », en grosses touches rondes avec une icône et un mot. « Dormir » la rejoint avec l'US-41, qui le fait fonctionner.
- Au toucher de « Nourrir », un aliment arrive à la bouche de la créature : un poisson pour le félin, une baie pour le faon, un piment doux pour le dragon (aliments dans `game.ts`).
- Toute l'animation se joue à la bouche : la créature l'ouvre grand et croque l'aliment en trois bouchées ; il rapetisse à chaque bouchée et quelques miettes tombent du menton. Puis elle se tapote le ventre, des cœurs s'envolent et une bulle dit « Miam ! ». Un son de croque accompagne les bouchées, si les sons sont activés.
- Ensuite, la créature est repue pendant 2 heures (valeur de jeu) : « Nourrir » reste visible mais grisé, avec « J'ai le ventre plein ! ». Toucher la créature pendant ce temps la fait sauter, comme d'habitude.
- Le repas est enregistré : l'autre téléphone voit la créature repue, sans revoir l'animation.
- VoiceOver annonce « Miam ! Léo a bien mangé. » et lit « Nourrir, indisponible : ventre plein » pendant la digestion.

Qualité :

- Une fonction pure de `src/domain` dit si la créature a faim, à partir de l'heure du dernier repas ; ses tests couvrent les limites.
- Un test e2e nourrit la créature, voit « Nourrir » grisé sur un second téléphone, puis avance l'horloge et le voit redevenir disponible.
- `npm run check:config` passe avec une autre durée de digestion.

Hors périmètre : choisir l'aliment, gourmandises qui rapportent des points, faim qui augmente avec le temps.

### US-40 Nettoyer les cacas

En tant qu'enfant, je veux nettoyer les petits cacas de ma créature en les touchant, afin qu'elle soit contente.

- 3 heures après chaque repas (valeur de jeu), un petit caca apparaît par terre, à côté de la créature, avec trois lignes d'odeur qui ondulent. Il n'a pas de visage. La créature, elle, reste souriante.
- Au plus 3 cacas sont visibles à la fois (valeur de jeu) : ils se placent à gauche puis à droite de la créature, sans la cacher. Seuls les 3 derniers apparus comptent : nettoyer ceux qu'on voit suffit, les plus anciens ne reviennent pas.
- Toucher un caca le nettoie : des étincelles, le caca disparaît en tournant, et la créature saute de joie avec des cœurs. Un son de bulles accompagne le nettoyage, si les sons sont activés.
- Chaque caca est un bouton pour VoiceOver : « Nettoyer le caca ». Après, il annonce « Tout propre ! Léo est content. »
- Un caca apparaît même si aucun téléphone n'est ouvert : sa présence se déduit de l'heure du repas, jamais d'une tâche planifiée.
- Un caca nettoyé disparaît sur l'autre téléphone sans recharger, et ne peut pas être nettoyé deux fois.
- Laisser un caca n'a aucune conséquence : ni points, ni humeur, ni message de reproche.
- Sur l'accueil, la carte de l'enfant montre une petite icône quand un caca attend.

Qualité :

- Une fonction pure de `src/domain` donne les cacas visibles à partir des repas, de l'heure et du maximum ; ses tests couvrent l'heure d'apparition et le maximum.
- Un test e2e nourrit, avance l'horloge, voit le caca, le nettoie, puis vérifie qu'il a disparu sur un second téléphone.

Hors périmètre : maladie, mouches, nettoyage obligatoire, cacas sans repas.

### US-41 Faire dormir sa créature

En tant qu'enfant, je veux mettre ma créature au lit et la réveiller quand je veux, afin de vivre la journée avec elle.

- Le bouton « Dormir » (lune) met la créature au lit. L'écran de la créature passe en mode nuit : fond bleu nuit, étoiles qui scintillent doucement, une lune. Le texte reste lisible (contraste AA).
- La créature dort couchée sur le ventre, le menton posé sur les pattes avant, les yeux fermés, le corps étiré sur le côté jusqu'à la queue. Le corps suit les proportions de la créature debout : chez le bébé, il dépasse à peine de la tête. Le dragon garde ses crêtes et sa queue pointue, le félin sa longue queue au bout enroulé, le faon ses taches, ses sabots et sa petite queue dressée. Elle respire plus lentement et des « z » s'envolent. Chaque espèce et chaque stade a sa pose, dessinée dans `docs/reference/sommeil.html` ; les accessoires de la tête restent portés, ceux du cou sont cachés.
- L'œuf ne dort pas : il n'a pas de bouton « Dormir ».
- Le bouton devient « Réveiller » (soleil). Au toucher, l'écran repasse en jour, la créature s'étire, bâille et se relève. On passe du jour à la nuit autant qu'on veut, sans limite.
- Pendant le sommeil, toucher la créature ne la réveille pas : elle sourit dans son sommeil et un cœur s'envole. « Nourrir » est masqué ; les cacas restent visibles et se nettoient.
- Donner des points ou accomplir une mission reste possible la nuit. Une célébration (éclosion, nouveau stade, nouvel accessoire) réveille la créature avant de s'afficher.
- Le sommeil est partagé : l'autre téléphone passe en mode nuit sur l'écran de cet enfant, sans recharger. L'accueil et les autres enfants restent en mode jour ; la carte de l'enfant montre une petite lune.
- La barre d'état de l'iPhone suit le mode nuit sur l'écran de la créature.
- VoiceOver lit « Léo dort » sur la créature.

Qualité :

- Des tests du composant vérifient la pose couchée de chaque espèce et de chaque stade, dans le cadre, avec les accessoires portés.
- Un test e2e couche la créature, voit le mode nuit sur un second téléphone, puis la réveille.

Hors périmètre : coucher automatique à une heure donnée, réveil programmé, mode nuit de toute l'app.

## Itération 14 · Voir venir les cadeaux

L'enfant voit sur la jauge de sa créature quand arrive le prochain accessoire, pour savoir que bientôt il aura un cadeau. Maquette : `docs/reference/cadeaux.html`.

### US-42 Des cadeaux sur la jauge

En tant qu'enfant, je veux voir sur la jauge les cadeaux qui arrivent, afin de savoir que bientôt ma créature aura un nouvel accessoire.

- Chaque accessoire à gagner pendant le stade en cours est un petit paquet cadeau posé sur la jauge, à son palier (valeurs de `game.ts`). Le paquet ne montre pas l'accessoire : la surprise reste entière, comme dans la garde-robe.
- Paquet fermé : à venir. Le prochain se dandine doucement. Paquet ouvert, avec une petite étoile : déjà gagné.
- Sous la jauge, le texte annonce le plus proche : « Encore 10 points avant un cadeau », puis, plus clair, « Encore 80 points avant Petit ». Quand aucun cadeau n'attend avant le stade suivant, seule la seconde ligne reste.
- Adulte : la jauge ne reste plus pleine. Elle mène du seuil de l'adulte au dernier cadeau. Une fois tout gagné, elle est pleine et dit « Tous les cadeaux sont gagnés ! ».
- L'œuf n'a pas de cadeau : sa jauge ne change pas.
- La carte de l'accueil montre les mêmes paquets, plus petits ; son texte ne change pas.
- VoiceOver lit « Progression vers Petit, encore 10 points avant un cadeau, encore 80 points avant Petit ». Les paquets sont décoratifs.
- Seul le prochain paquet bouge (`transform`) ; avec « Réduire les animations », il reste immobile.

Qualité :

- Une fonction pure de `src/domain` donne les cadeaux du stade en cours (palier, gagné ou non, prochain) et les points restants ; ses tests couvrent chaque stade, l'adulte et l'œuf.
- Un test e2e voit les paquets et le texte, donne des points jusqu'au prochain cadeau et voit le paquet s'ouvrir.
- `npm run check:config` passe avec d'autres paliers.

Hors périmètre : montrer l'accessoire avant de le gagner, choisir son cadeau, cadeaux réels.

## Itération 15 · Des soins récompensés

Prendre soin de sa créature rapporte un petit point : l'enfant est encouragé à la nourrir et à la nettoyer, sans que ces soins deviennent une corvée.

### US-43 Un point pour chaque soin

En tant qu'enfant, je veux gagner 1 point quand je nourris ma créature ou que je nettoie un caca, afin d'être récompensé quand je m'en occupe.

- Nourrir la créature rapporte 1 point. Nettoyer un caca rapporte 1 point. Ce nombre est une valeur de jeu (`game.ts`), la même pour les deux soins.
- Le point est donné en même temps que le soin, par la base, en une seule opération : un repas refusé (ventre plein) ou un caca déjà nettoyé ne rapporte rien, même si les deux téléphones touchent en même temps.
- Pendant l'animation, un petit « +1 » s'envole au-dessus de la créature. Le total se met à jour, sur les deux téléphones.
- Si le point fait franchir un palier, la célébration (nouvel accessoire, nouveau stade) s'affiche après l'animation du repas ou du nettoyage.
- L'historique montre ces points : « A mangé » ou « A nettoyé un caca », avec le parent dont le téléphone a servi. Ils ne s'annulent pas : ni le repas ni le caca ne reviennent.
- Dormir et se réveiller ne rapportent rien.
- Les limites existantes tiennent le compte : un repas toutes les 2 heures au plus, un caca par repas, et seuls les 3 derniers cacas comptent.
- VoiceOver ajoute « +1 point » à l'annonce : « Miam ! Léo a bien mangé. +1 point. »

Qualité :

- Les fonctions `feed` et `clean_poop` écrivent le repas ou le nettoyage et la ligne de points ensemble ; les tests de la base couvrent le point donné, le soin refusé sans point, et la valeur bornée.
- Un test e2e nourrit, nettoie, voit le total monter de 2 et les deux lignes dans l'historique.
- `npm run check:config` passe avec une autre valeur.

Hors périmètre : points pour le sommeil, bonus de régularité, perte de points pour un soin oublié.

## Itération 16 · Routines

Le parent prépare des routines pour un enfant, par exemple « Routine du soir » : une petite liste de gestes (se laver les dents, mettre son pyjama, lire une histoire), les jours où elle revient, une heure d'apparition et une heure de fin, et des points. À l'heure dite, la routine apparaît sous la créature ; l'enfant coche chaque geste fait. La dernière case cochée fait danser la créature dans une pluie d'étoiles, et les points arrivent. Maquette : `docs/reference/routines.html`.

Règles de la fonctionnalité :

- Une routine ne retire jamais de points. Une routine pas finie à l'heure de fin disparaît sans rien dire ni retirer ; le lendemain, tout est à refaire.
- Une routine rapporte ses points au plus une fois par jour où elle revient, ce que la base garantit.
- Le toucher de l'enfant sur le téléphone du parent suffit. Le parent garde l'annulation sous 5 minutes depuis l'historique, comme pour un don ou une mission.
- Les jours et les heures sont ceux du téléphone, à l'heure locale de la famille.
- Le maximum de routines par enfant, le maximum de gestes, les points proposés par défaut et la liste des images sont des valeurs de jeu, dans `game.ts`.

### US-44 Préparer les routines d'un enfant

En tant que parent, je veux créer, modifier et supprimer les routines de mon enfant, afin de l'aider à prendre de bonnes habitudes.

- Sur la page d'un enfant, un bouton « Routines » ouvre une feuille : la liste de ses routines (nom, jours, heures, nombre de gestes, points) et un bouton « Nouvelle routine ».
- Une routine a :
  - un nom obligatoire, de 1 à 30 caractères ;
  - une image, choisie parmi 12 pictogrammes dessinés pour l'app (lune, soleil, brosse à dents, bain, pyjama, livre, cartable, repas, ranger, câlin, étoile, sport), la lune par défaut. La liste est dans `game.ts` ; la base refuse une image inconnue. L'image se voit dans la liste du parent, sur la carte de la routine et sur « Bravo ! ». Elle est décorative pour VoiceOver, qui lit le nom de la routine ;
  - de 1 à 8 gestes, chacun de 1 à 40 caractères, dans l'ordre choisi ; un geste s'ajoute et se retire ;
  - des jours de la semaine, tous cochés par défaut (un seul jour coché : la routine revient chaque semaine) ;
  - une heure d'apparition et une heure de fin, au quart d'heure, le même jour, la fin après l'apparition (19 h – 21 h par défaut) ;
  - des points, choisis comme pour un don.
- Une saisie incorrecte affiche un message clair sous le champ concerné, et rien n'est enregistré.
- Un enfant a au plus 3 routines, maximum lu dans `game.ts`. Au-delà, « Nouvelle routine » explique pourquoi il est indisponible.
- Toucher une routine de la liste l'ouvre pour la modifier. Une modification vaut dès maintenant ; si les gestes changent, les cases du jour repartent vides.
- Supprimer une routine demande confirmation. Les points déjà gagnés restent.
- Une routine créée, modifiée ou supprimée apparaît sur l'autre téléphone sans recharger.
- Les routines sont en base avec RLS : seuls les parents de la famille les lisent et les écrivent. La base refuse un nom ou un geste vide ou trop long, une image inconnue, des points hors limites, des heures incohérentes et aucun jour. Les maximums de gestes et de routines sont des valeurs de jeu vérifiées par l'app ; la base tient seulement un filet plus large, 20 gestes et 20 routines par enfant, comme pour les missions (ADR 0021, 0032). La remise à zéro et la suppression du dernier compte les effacent.

Qualité : un test e2e crée une routine, la retrouve sur le second téléphone, la modifie puis la supprime ; des tests de la base couvrent les refus.

Hors périmètre : une routine pour plusieurs enfants à la fois, copier une routine, une routine qui passe minuit, des modèles de routines tout prêts.

### US-45 Faire sa routine

En tant qu'enfant, je veux voir ma routine à l'heure où elle commence et cocher chaque geste que j'ai fait, afin de savoir où j'en suis.

- Un jour où elle revient, de l'heure d'apparition à l'heure de fin, la routine apparaît sous la créature dans une carte : son image, son nom, ses points, « jusqu'à 21 h », et une case par geste.
- Une case se coche d'un toucher, et se décoche d'un autre tant que la routine n'est pas finie. Les cases font au moins 44 px.
- Les cases cochées apparaissent sur l'autre téléphone sans recharger, et restent cochées si l'app se ferme.
- La carte apparaît et disparaît d'elle-même à l'heure, même si l'écran reste ouvert. À l'heure de fin, les cases non cochées sont oubliées, sans message de reproche.
- Plusieurs routines en même temps s'empilent, la plus proche de sa fin d'abord.
- L'œuf peut avoir des routines. La carte reste visible quand la créature dort.
- VoiceOver lit chaque geste avec son état (« Se laver les dents, coché »), et le nombre de gestes faits.
- Sur l'accueil, la carte de l'enfant indique une routine en cours (« Routine : 2/4 »).
- Le jour et l'heure se calculent dans une fonction pure de `src/domain`, testée autour des heures d'apparition et de fin, et d'un jour sans routine.

Qualité : un test e2e avance l'horloge, voit la routine apparaître, coche deux cases, les retrouve sur le second téléphone, puis la voit disparaître à l'heure de fin.

### US-46 Routine terminée

En tant qu'enfant, je veux une belle récompense quand j'ai coché toute ma routine, afin d'avoir envie de la refaire demain.

- La dernière case cochée termine la routine : des étoiles jaillissent de la carte, la créature danse, un son de réussite joue (si les sons sont activés), et « +10 » s'envole. L'œuf oscille de joie.
- Les points promis s'ajoutent ensuite au total ; les célébrations habituelles suivent (nouvel accessoire, nouveau stade), l'une après l'autre, sur les deux téléphones.
- Jusqu'à l'heure de fin, la carte dit « Bravo Léo ! Routine du soir terminée · +10 points ».
- Les points apparaissent dans l'historique : « Routine : routine du soir ». Le parent peut les annuler sous 5 minutes : la dernière case se décoche, et la routine peut être finie de nouveau.
- La base garantit les points une seule fois par routine et par jour, même si les deux téléphones cochent la dernière case en même temps.
- Si l'envoi échoue, la case reste décochée et un message propose de réessayer.
- Les animations n'utilisent que `transform` et `opacity` ; avec « Réduire les animations », un simple fondu.

Qualité : un test e2e coche toutes les cases, voit l'animation et le total monter des points promis, retrouve la ligne dans l'historique, puis l'annule.

Hors périmètre : bonus pour plusieurs jours de suite, statistiques, rappels ou notifications.

## Itération 17 · Un écran de créature rangé

Avec les missions, les routines, les cacas, les soins, la garde-robe et les boutons, l'écran d'un enfant fait jusqu'à 2,3 hauteurs d'iPhone, et « Donner des points » finit tout en bas. L'écran se range en trois zones fixes : la scène (la créature et ce qui la touche), la liste « Maintenant » (ce qui attend l'enfant) et une barre d'action fixée en bas. Étude et maquettes : `docs/reference/ecran-creature-ux.html` (piste A).

Règles de l'itération :

- Aucune règle de jeu ne change : points, célébrations, animations et feuilles existantes restent les mêmes.
- Ce que fait l'enfant reste visible à l'écran ; ce que prépare le parent (lancer une mission, gérer les routines, habiller) passe derrière le bouton « ＋ ».
- Cibles tactiles de 44 px minimum ; seuls `transform` et `opacity` s'animent.
- Chaque story améliore l'écran seule, et les e2e existants s'adaptent sans perdre de cas.

### US-47 Une barre d'action fixe

En tant que parent, je veux « Donner des points » toujours sous le pouce, afin de récompenser sans faire défiler l'écran.

- En bas de l'écran de la créature, une barre fixe porte « Donner des points » (action principale) et un bouton « ＋ » ; elle reste visible quand on fait défiler, au-dessus de la zone de sécurité de l'iPhone.
- « ＋ » ouvre une feuille avec « Lancer une mission » et « Routines », chacun avec son état (« 2 en cours », « 2 aujourd'hui »). Ils ouvrent les feuilles existantes.
- Quand le maximum de missions est atteint, la ligne « Lancer une mission » dit pourquoi, comme le bouton aujourd'hui.
- Le contenu de l'écran n'est jamais caché derrière la barre : le bas de la page laisse sa hauteur libre.
- VoiceOver lit « Donner des points », puis « Préparer : mission, routines, garde-robe » pour « ＋ ».
- La nuit, la barre prend les couleurs de la nuit.

Qualité : les e2e qui lancent une mission ou ouvrent les routines passent par « ＋ » ; un e2e vérifie que « Donner des points » est visible sans défiler, avec tout affiché.

### US-48 La garde-robe dans une feuille

En tant que parent, je veux ouvrir la garde-robe quand j'en ai besoin, afin qu'elle n'encombre plus l'écran.

- La garde-robe quitte l'écran et s'ouvre depuis la feuille « ＋ », ligne « Garde-robe » avec le nombre d'accessoires débloqués.
- La feuille garde les onglets par poste, les vignettes, et habille la créature en direct : la créature reste visible au-dessus de la feuille.
- Un accessoire débloqué depuis la dernière ouverture est signalé par un point sur « ＋ » et sur la ligne « Garde-robe ».
- Un œuf sans accessoire débloqué voit la ligne grisée, avec « Les accessoires arrivent avec les points ».

Qualité : les e2e de la garde-robe ouvrent la feuille ; aucun cas de test n'est perdu.

### US-49 Une scène à hauteur fixe

En tant qu'enfant, je veux voir ma créature en grand avec tout ce qui la concerne autour d'elle, afin de comprendre d'un coup d'œil ce qu'elle attend.

- La créature est dans une scène de hauteur fixe, sans vide qui varie selon la mission.
- La bulle de mission est plus compacte et se pose en haut de la scène ; « Mission accomplie » et « Retirer » restent accessibles.
- Les cacas sont posés au sol de la scène, de part et d'autre de la créature.
- Nourrir et Dormir deviennent deux boutons ronds de 48 px dans la scène, nommés en dessous. Endormie, Nourrir disparaît et Dormir devient Réveiller, au même endroit.
- Un œuf n'a pas de boutons de soin. Les célébrations, l'éclosion et les animations ne changent pas.
- La progression (stade, total, jauge et cadeaux) tient sous la scène en trois lignes au plus.

Qualité : un e2e avec tout affiché vérifie que la créature, la bulle, les cacas et les soins sont visibles sans défiler sur un iPhone.

### US-50 La liste « Maintenant »

En tant qu'enfant, je veux voir en une liste courte ce que je peux faire maintenant, afin de ne pas me perdre quand il y a beaucoup de choses.

- Sous la progression, « Maintenant » liste dans l'ordre : la mission de la bulle (avec « Fait »), les routines en cours (la plus proche de sa fin d'abord), puis les autres missions.
- Seule la première routine est dépliée ; les autres tiennent sur une ligne (image, nom, heure de fin, « 1/3 » et pastilles). En toucher une la déplie et replie la précédente.
- Une routine terminée reste dépliée avec son « Bravo » jusqu'à sa fin.
- Sans rien en attente, une ligne douce remplace la liste : « Rien en attente. Bravo Léo ! ».
- Chaque erreur s'affiche dans la carte ou la zone qu'elle concerne.
- VoiceOver lit chaque carte repliée avec son état (« Routine du soir, 1 geste fait sur 3, replié »).

Qualité : un e2e avec deux missions et deux routines vérifie l'ordre, le dépliage d'une seule routine et que l'écran ne dépasse pas 1,3 hauteur d'iPhone.

## Refonte native en Flutter (itérations 18 à 28)

Éclo est réécrite en Flutter pour paraître sur l'App Store et sur Google Play (ADR 0034). La connexion passe à Apple et Google (ADR 0035). L'app Flutter vit dans `mobile/` et partage `supabase/` avec l'app web.

Règles de la refonte :

- Aucune nouvelle fonctionnalité : l'app web en production est la référence. Seuls changent la connexion (ADR 0035) et le dessin de la créature, décidé ensemble.
- Les règles du jeu restent celles de ce document et des ADR : points qui ne baissent jamais, stade et accessoires dérivés, valeurs de jeu dans `mobile/lib/config/game.dart` (miroir de `game.ts`), espèce cachée avant l'éclosion.
- Chaque story traduit en Dart les règles du domaine dont elle a besoin, avec leurs tests (couverture 100 % sur `lib/domain`).
- L'écran de la créature suit dès le départ la disposition de l'ADR 0033 : scène, « Maintenant », barre fixe et « ＋ ».
- Cibles tactiles de 44 points minimum ; textes lus par VoiceOver et TalkBack ; animations fluides.
- La base ne change que si l'app web reste compatible.
- Chaque brique se termine par un **test ensemble** sur téléphone, avant la brique suivante.

## Itération 18 · Le socle Flutter

### US-51 Créer l'application Flutter

En tant que développeur, je veux une application Flutter prête à grandir, afin de construire chaque brique sur un socle vérifié.

- `mobile/` contient un projet Flutter « Éclo » (Android et iOS), avec le nom, l'icône provisoire et la couleur de fond de l'app web.
- Trois dossiers : `lib/domain/` (Dart pur), `lib/data/` (seul accès à Supabase) et `lib/features/` et `lib/components/` (interface). Un test d'architecture refuse un import qui franchit une frontière.
- Riverpod pour l'état ; `supabase_flutter` configuré avec l'URL et la clé `anon`, passées à la compilation, jamais dans le dépôt.
- `lib/config/game.dart` reprend les valeurs de `src/config/game.ts`, et un test compare les deux fichiers.
- La CI lance, sur chaque PR qui touche `mobile/` : format, analyse, tests avec couverture, build Android, build iOS sur macOS. Elle bloque la fusion si l'une échoue.
- CLAUDE.md décrit les commandes Flutter et la structure de `mobile/`.

Test ensemble : l'app s'installe sur un téléphone Android et affiche l'écran d'accueil d'Éclo.

## Itération 19 · Connexion et famille

### US-52 Se connecter

En tant que parent, je veux me connecter avec Google ou avec un code reçu par e-mail, afin d'entrer dans l'app comme dans une application classique.

- L'écran d'accueil propose « Se connecter avec Google » et « Recevoir un code par e-mail ». « Se connecter avec Apple » arrive à la US-66.
- Le code à 6 chiffres suit les règles de l'app web : format vérifié, renvoi possible, message clair si le code est faux ou expiré.
- La session reste ouverte après fermeture de l'app et se rafraîchit seule ; une requête bloquée abandonne après 15 s avec « Pas de connexion » et « Réessayer ».
- « Se déconnecter » ramène à l'écran d'accueil.

Test ensemble : connexion avec Google sur ton téléphone, puis avec le code par e-mail ; l'app rouverte reste connectée.

### US-53 Retrouver sa famille et lier son compte

En tant que parent, je veux retrouver ma famille et lier mon compte Google à mon compte existant, afin de garder mes enfants et leurs points.

- Un parent sans famille crée une famille ou rejoint celle de l'autre parent avec le code famille, comme sur l'app web.
- Dans les réglages, un parent connecté par e-mail lie son compte Google (puis Apple à la US-66). Ensuite, se connecter avec Google ouvre le même compte, avec sa famille.
- Le code famille s'affiche et se copie.
- Un compte Google qui n'est lié à rien crée un nouveau parent, sans famille.

Test ensemble : tu te connectes par e-mail, tu lies Google, tu te reconnectes avec Google et tu retrouves tes enfants.

## Itération 20 · La créature

### US-54 Atelier de design de la créature

En tant que famille, je veux choisir ensemble le dessin de la créature native, afin qu'elle reste reconnaissable et gagne en finesse.

- Maquettes dans `docs/reference/` : les trois espèces aux cinq stades, les œufs, les palettes, avec au moins deux pistes de rendu (fidèle à `creature-v3.html`, ou plus riche grâce à Flutter).
- La piste choisie, et ce qui change par rapport à l'app web, sont notés dans une ADR.
- Rien d'imité d'un personnage existant.

Test ensemble : on choisit la piste sur les maquettes. Cette story ne se fait pas en autonomie.

### US-55 Dessiner la créature

En tant qu'enfant, je veux voir ma créature dans l'app native, afin de la reconnaître.

- La créature est dessinée en Flutter (`CustomPainter`) selon la piste choisie : trois espèces, cinq stades, une palette par enfant, les trois œufs.
- Une page de démonstration montre toutes les combinaisons, comme `/demo/creature`.
- Avant l'éclosion, seul le type d'œuf est montré et lu par VoiceOver.

Test ensemble : on parcourt la page de démonstration sur ton téléphone.

### US-56 Animer la créature

En tant qu'enfant, je veux que ma créature vive, afin d'avoir envie de la toucher.

- La créature respire et cligne des yeux ; l'œuf oscille.
- Un toucher la fait sauter avec des cœurs.
- Avec « Réduire les animations » activé, elle reste immobile, sans perdre les retours.

Test ensemble : tu touches la créature de chaque espèce.

## Itération 21 · Enfants

### US-57 Voir et ajouter ses enfants

En tant que parent, je veux voir mes enfants et en ajouter un, afin que chacun ait sa créature.

- L'accueil liste les enfants de la famille, avec leur créature et leur total.
- « Ajouter un enfant » demande le prénom, la couleur et le type d'œuf, définitifs, avec les mêmes limites que l'app web (20 enfants).
- Les enfants ajoutés sur l'autre téléphone apparaissent en direct.

Test ensemble : tu retrouves tes enfants, et un enfant de test ajouté sur l'émulateur apparaît sur ton téléphone.

## Itération 22 · Points

### US-58 Donner des points et voir grandir

En tant que parent, je veux donner des points depuis l'écran d'un enfant, afin de récompenser un bon comportement.

- L'écran de l'enfant suit l'ADR 0033 : en-tête avec le total, scène, progression, « Maintenant » (vide pour l'instant), barre fixe avec « Donner des points » et « ＋ ».
- « Donner des points » ouvre la même feuille que l'app web (motifs, montants du jeu).
- Le total, le stade et la jauge sont dérivés des points ; une évolution et une éclosion sont célébrées.

Test ensemble : tu donnes des points à un enfant de test jusqu'à l'éclosion.

### US-59 Synchroniser et consulter l'historique

En tant que parent, je veux voir les points donnés sur l'autre téléphone et pouvoir annuler une erreur, afin de tenir les comptes à deux.

- Les points donnés sur l'autre téléphone, ou sur l'app web, arrivent en direct.
- L'historique liste les points de l'enfant avec leur motif et leur donneur.
- Un point se retire dans les 5 minutes après l'avoir donné, jamais au-delà.

Test ensemble : tu donnes des points sur l'app web, ton téléphone les affiche ; tu en annules un.

## Itération 23 · Accessoires

### US-60 Débloquer et habiller

En tant qu'enfant, je veux débloquer des accessoires et habiller ma créature, afin de la rendre unique.

- Les accessoires se débloquent aux paliers du jeu, et leurs cadeaux apparaissent sur la jauge.
- La garde-robe s'ouvre depuis « ＋ » dans une feuille ; un point signale les accessoires nouveaux.
- La créature porte ses accessoires partout où elle apparaît.

Test ensemble : un enfant de test débloque un accessoire et le porte.

## Itération 24 · Missions

### US-61 Lancer et accomplir une mission

En tant que parent, je veux lancer une mission et la valider, afin de motiver un effort précis.

- Mêmes règles que les US-36 à 38 : lancer depuis « ＋ », bulle au-dessus de la créature, « ✓ Fait » dans « Maintenant », temps qui passe sans retrait de points, relancer ou fermer.
- Les missions de l'autre téléphone arrivent en direct.

Test ensemble : une mission lancée sur l'app web est accomplie sur ton téléphone.

## Itération 25 · Soins

### US-62 Nourrir, nettoyer, faire dormir

En tant qu'enfant, je veux prendre soin de ma créature, afin de m'en occuper chaque jour.

- Mêmes règles que les US-39 à 41 et 43 : repas, cacas à nettoyer, sommeil et nuit, un point par soin dans les limites du jeu.
- Nourrir et Dormir sont dans la scène, comme sur l'app web.

Test ensemble : une journée de soins sur un enfant de test.

## Itération 26 · Routines

### US-63 Préparer et faire ses routines

En tant que famille, je veux les routines dans l'app native, afin de garder nos habitudes.

- Mêmes règles que les US-44 à 46 et 50 : préparer depuis « ＋ », routines du jour dans « Maintenant », une seule dépliée, gestes cochés, « Bravo » et points.

Test ensemble : la routine du soir faite sur ton téléphone.

## Itération 27 · Réglages

### US-64 Les réglages

En tant que parent, je veux les mêmes réglages que sur l'app web, afin de garder la main sur nos données.

- Sons activés ou coupés, gardés sur le téléphone.
- Remettre à zéro et supprimer son compte, avec les mêmes confirmations et les mêmes règles que l'ADR 0019.
- Comptes liés (US-53) visibles.

Test ensemble : sur un compte de test, remise à zéro puis suppression.

## Itération 28 · Natif et publication

### US-65 Les touches natives

En tant que parent, je veux une app qui se comporte comme une vraie application, afin de l'utiliser naturellement.

- Une vibration légère au toucher de la créature et quand des points sont donnés, coupée si le téléphone la coupe.
- Le code famille se partage par la feuille de partage du téléphone.
- Icône et écran de lancement définitifs.

Test ensemble : sur ton téléphone Android, puis sur ton iPhone par TestFlight.

### US-66 Se connecter avec Apple

En tant que parent sur iPhone, je veux me connecter avec Apple, afin d'utiliser mon compte habituel.

- « Se connecter avec Apple » sur iPhone, et liaison d'un compte existant dans les réglages (US-53).
- Supprimer son compte révoque aussi le jeton Apple, par une Edge Function Supabase.
- Demande le compte développeur Apple.

Test ensemble : connexion avec Apple sur ton iPhone, et liaison à ton compte.

### US-67 Publier

En tant que famille, je veux installer Éclo depuis les stores, afin de ne plus passer par Safari.

- Politique de confidentialité publique, et fiches de confidentialité des stores remplies (catégorie pour les parents, pas « Enfants »).
- L'app passe le test fermé de Google Play, puis la revue d'Apple.
- Une ADR décide de l'avenir de l'app web.

Test ensemble : tu installes Éclo depuis l'App Store et depuis Google Play.

## Référence : seuils

| Seuil | Événement                 |
| ----- | ------------------------- |
| 0     | Œuf                       |
| 30    | Éclosion : Bébé           |
| 60    | Nœud (front)              |
| 80    | Nœud papillon (cou)       |
| 100   | Lunettes rondes (yeux)    |
| 125   | Casquette (tête)          |
| 150   | Petit                     |
| 200   | Bonnet (tête)             |
| 240   | Lunettes de soleil (yeux) |
| 280   | Fleur (front)             |
| 340   | Foulard (cou)             |
| 400   | Grand                     |
| 450   | Coccinelle (front)        |
| 500   | Écharpe (cou)             |
| 570   | Lunettes cœur (yeux)      |
| 650   | Couronne (tête)           |
| 725   | Masque de héros (yeux)    |
| 800   | Adulte                    |
| 900   | Étoile (front)            |
| 1050  | Médaille (cou)            |
| 1200  | Chapeau magique (tête)    |

Catégories de la V1, remplacées par un don libre de 1 à 50 points avec l'US-22 : Ranger sa chambre (10), Écouter du premier coup (10), Coup de cœur (10). Annulation possible sous 5 minutes.
