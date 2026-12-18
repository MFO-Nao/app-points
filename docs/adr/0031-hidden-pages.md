# 0031 · Les pages gardées cachées par le routeur

- Statut : acceptée
- Date : 2026-12-18

## Contexte

Avec `cacheComponents`, Next.js ne démonte pas une page quand on la quitte : il la cache (`<Activity>` de React) en gardant son état, et la remontre telle quelle au retour. Le formulaire « Nouvel œuf » revenait ainsi encore occupé (« Création… ») après la création d'un premier œuf, jusqu'au redémarrage de l'app.

## Décision

- Un formulaire qui crée quelque chose puis change de page se remet à zéro avant de partir (champs, choix et état occupé), comme le recommande le guide de Next.js « Preserving UI state ».
- Les tests e2e cherchent les éléments par leur rôle, ou dans `main:visible` : une page cachée reste dans le document.

## Conséquences

- Garder un brouillon d'une page à l'autre reste possible là où c'est voulu ; c'est un choix à faire écran par écran.
