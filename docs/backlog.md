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

## Référence : seuils de la V1

| Seuil | Événement       |
| ----- | --------------- |
| 0     | Œuf             |
| 30    | Éclosion : Bébé |
| 60    | Nœud            |
| 100   | Lunettes rondes |
| 150   | Petit           |
| 200   | Bonnet          |
| 280   | Fleur           |
| 400   | Grand           |
| 500   | Écharpe         |
| 650   | Couronne        |
| 800   | Adulte          |

Catégories : Ranger sa chambre (10), Écouter du premier coup (10), Coup de cœur (10). Annulation possible sous 5 minutes.
