# 0039 · Publier sur les stores, et l'avenir de l'app web

- Statut : acceptée
- Date : 2026-12-23

## Contexte

L'app native est prête à paraître (US-67). Les stores demandent une politique de confidentialité publique, une façon de supprimer son compte sans l'app (Google Play), des déclarations sur les données et une app signée. Il faut aussi décider ce que devient l'app web, gelée depuis l'ADR 0034.

## Décision

### L'app web reste en ligne, gelée

- Elle n'est pas remplacée au jour de la sortie : une famille l'utilise, et la revue des stores peut durer ou échouer.
- Elle sert aussi les pages publiques que les stores affichent, et permet de supprimer son compte sans l'app, avec le code par e-mail.
- Elle ne reçoit que des corrections. Une migration reste compatible avec les deux apps.
- **On la réexamine trois mois après la sortie sur les deux stores.** Si plus personne n'y joue, le jeu est retiré ; les pages publiques et la suppression de compte restent.

### Pages publiques

- `/confidentialite` (politique) et `/suppression-compte` (mode d'emploi), lisibles sans connexion. L'app native ouvre la première depuis la connexion et les réglages (`url_launcher`, déjà apporté par Supabase).
- Le dépôt est public : ni nom ni adresse n'y figurent. Les pages renvoient au contact de la fiche de chaque store.
- Une nouvelle donnée gardée, ou un nouveau service, change la politique et les déclarations de [`docs/stores.md`](../stores.md) dans la même pull request.

### Fiches

- Textes et réponses des formulaires : [`docs/stores.md`](../stores.md). Public visé : les **parents** (18 ans et plus). Jamais la catégorie « Enfants » : l'enfant regarde l'écran du parent et n'a pas de compte.
- **iPhone seulement** (`TARGETED_DEVICE_FAMILY = 1`) : l'app est pensée pour une main. Un iPad l'ouvre à la taille d'un iPhone, sans écrans à dessiner ni captures à fournir.

### Signature et envoi

- Le workflow `release.yml` se lance à la main, depuis `main` seulement. Il produit l'app Android signée (`.aab`), à déposer dans la Play Console, et envoie l'app iPhone à TestFlight.
- Les clés sont des secrets de l'environnement GitHub `stores`, réservé à `main` : aucune pull request ne les voit. La signature iOS passe par les certificats gérés par Apple, donc sans Mac.
- La CI et `release.yml` compilent l'iPhone avec Xcode 26, que l'App Store exige.
- Pas de sauvegarde Android (`allowBackup="false"`) : la session du parent ne part pas dans Google Drive. Un transfert direct vers un nouveau téléphone peut encore la copier : c'est le choix du parent.
- Sans `android/key.properties`, l'app Android est signée par la clé de débogage : assez pour la tester, refusée par Google Play.

## Conséquences

- Publier rouvre les inscriptions de Supabase, fermées par l'ADR 0020. Deviner un code famille (ADR 0021) reste limité à 10 essais ratés par heure et par compte, mais les comptes ne sont plus comptés : à revoir si le nombre de familles grandit.
- L'e-mail intégré de Supabase n'envoie que quelques messages par heure : il faut un serveur d'envoi (SMTP) avant d'ouvrir l'app au public.
- Le plan gratuit de Supabase met en pause un projet inutilisé.
- Google Play demande 12 testeurs inscrits pendant 14 jours de suite avant la publication, pour un compte personnel récent.
