# 0033 · Un écran de créature rangé

- Statut : acceptée
- Date : 2026-12-18

## Contexte

Avec tout affiché en même temps (missions, routines, cacas, soins, garde-robe), l'écran de la créature faisait plus de deux hauteurs d'iPhone. « Donner des points », l'action la plus fréquente, finissait sous le pli. L'étude `docs/reference/ecran-creature-ux.html` a retenu la piste A : une scène, puis une barre d'action fixe (itération 17).

## Décision

- **Barre d'action fixe (US-47).** « Donner des points » et « ＋ » restent collés en bas de l'écran pendant le défilement, au-dessus de la zone de sécurité de l'iPhone, avec le fond de l'écran (qui suit la nuit).
- **Ce que le parent prépare passe derrière « ＋ »** : la feuille « Préparer » liste « Lancer une mission », « Routines » et « Garde-robe ». Chaque ligne donne son état (missions en cours, routines du jour, accessoires débloqués) et ouvre sa feuille existante. Une ligne qui ne peut rien faire reste lisible par VoiceOver : elle est annoncée estompée, avec sa raison (maximum atteint, chargement, lecture impossible, aucun accessoire).
- **La garde-robe dans une feuille (US-48).** Elle n'occupe plus l'écran. La créature reste visible au-dessus de la feuille et s'habille en direct.
- **Un point signale les accessoires nouveaux**, sur « ＋ » et sur la ligne « Garde-robe », jusqu'à l'ouverture de la garde-robe. Ce qui a été vu est gardé **sur le téléphone** (`localStorage`, nombre d'accessoires débloqués par enfant), comme le réglage des sons : chaque parent voit ce qui est nouveau pour lui. Ce n'est pas une donnée de jeu : rien en base.

- **Une scène à hauteur fixe (US-49)** réunit la créature et ce qui la touche : la bulle de mission, compacte, en haut ; les cacas au sol ; Nourrir à gauche et Dormir à droite, en disques de 48 px nommés dessous (Réveiller prend la place de Dormir). La créature prend la place laissée sous la bulle (requête de conteneur `cqh`), donc la scène ne grandit ni ne rétrécit avec la mission. Ce que disent les soins (ventre plein, erreurs) s'écrit juste sous la scène.
- **Le total passe dans l'en-tête**, à côté du prénom ; la progression tient sous la scène en trois lignes au plus : le stade et la ligne la plus proche (le prochain cadeau, sinon le stade suivant), la jauge, puis l'autre ligne. Un prénom long passe à la ligne : le total et « Historique » gardent la leur. VoiceOver lit la bulle, la créature, ses cacas, puis ses soins.
- **« Maintenant » (US-50)** liste sous la progression ce qui attend l'enfant, le plus pressé d'abord : la mission de la bulle, les routines en cours (la plus proche de sa fin d'abord), puis les autres missions, une ligne chacune. Les boutons de la mission quittent la bulle pour la première carte (« ✓ Fait », « Retirer la mission », puis « Relancer » ou « Fermer » une fois le temps passé) : la bulle ne fait que montrer la mission, et la créature garde sa place dans la scène. La démo garde la bulle avec ses boutons.
- **Une seule routine dépliée** : celle choisie, sinon la première pas finie ; les autres tiennent sur une ligne (image, nom, fin, « 1/3 », pastilles), un bouton `aria-expanded` que VoiceOver lit avec son état. Une routine finie reste dépliée avec son « Bravo » jusqu'à sa fin. Le choix n'est pas gardé : il revient à la première en rouvrant l'écran. Sans rien en attente : « Rien en attente. Bravo Léo ! ».
- **Chaque erreur dans sa carte** : celles d'une mission dans sa carte, celles d'une routine dans la sienne ; la lecture des missions ou des routines qui échoue s'écrit en tête de « Maintenant », avec « Réessayer », et « Rien en attente » attend que les deux soient lues.
- Avec deux missions et deux routines, l'écran tient dans 1,3 hauteur d'iPhone : la scène passe à 19 rem.

## Conséquences

- Les e2e ouvrent les missions, les routines et la garde-robe par « ＋ » (`e2e/support/prepare.ts`, `e2e/support/wardrobe.ts`).
- Un téléphone qui n'a jamais ouvert la garde-robe montre le point dès qu'un accessoire est débloqué, y compris pour les accessoires d'avant la mise à jour : cela aide à trouver la garde-robe à son nouvel endroit.
- Après un effacement, les compteurs des enfants supprimés restent sur le téléphone, inutilisés : ils ne disent rien de personnel.

## Mise à jour : l'app native (US-58)

- L'écran de l'enfant de l'app Flutter suit la même disposition : en-tête avec le total, scène à hauteur fixe, progression, « Maintenant », puis la barre fixe « Donner des points » et « ＋ ». Une carte de l'accueil l'ouvre.
- Tant que les missions, les routines et la garde-robe ne sont pas portées (US-60 à 62), « ＋ » ouvre une feuille « Préparer » qui le dit, et « Maintenant » montre « Rien en attente ».
- La créature réagit à chaque hausse du total, de ce téléphone ou de l'autre ; un nouveau stade ouvre la célébration plein écran (éclosion puis espèce, ou « Ta créature a grandi ! »), fermée par un toucher ou « Continuer ». Les sons, les confettis et les cadeaux sur la jauge viendront avec leurs stories.
