# 0024 · Un seul type de résultat dans la couche données

- Statut : acceptée
- Date : 2026-12-16

## Contexte

Chaque dépôt de `src/data` avait son type de résultat (`FamilyResult`, `ChildrenResult`, `PointsResult`, `EraseResult`…), sa fonction `failureOf` et une copie du même `try … catch`, une vingtaine de fois en tout. Les écrans recopiaient les messages « Pas de connexion » et « Un problème est survenu ». Rien ne vérifiait que les messages levés par les fonctions SQL (`family_full`, `too_many_children`…) étaient ceux qu'attendaient les dépôts : un message renommé d'un seul côté se serait affiché comme « Un problème est survenu ».

## Décision

- **Un seul type `Result<T, F>`** (`src/data/result.ts`). Tout échec contient au moins `DataFailure`, c'est-à-dire `network` ou `unknown`. Un dépôt n'ajoute que les échecs qu'il peut vraiment rendre : ajouter un enfant peut échouer pour un prénom invalide, choisir sa tenue non.
- **Un seul assistant `request()`** traite trois cas :
  - une requête qui n'atteint pas le serveur (exception, ou statut 0) donne `network` ;
  - un message levé par une fonction SQL est traduit avec la table `…_RAISED` du dépôt ;
  - toute autre erreur donne `unknown`.
    `parse()` vérifie les données avec un schéma Zod.
- **Les messages « réseau » et « inconnu » sont écrits une seule fois**, dans `src/features/messages/dataMessages.ts`. Les messages propres à un écran restent à côté de lui (« la tenue n'est pas enregistrée »…).
- **Un test de contrat** (`supabase/tests/raisedMessages.test.ts`) applique les migrations, lit les fonctions telles qu'elles sont maintenant, et compare les messages qu'elles lèvent à ceux que les dépôts traduisent. `not_authenticated` et `no_family` sont listés à part (`GUARD_MESSAGES`) : ce sont des gardes contre des appels que l'app ne fait jamais.
- **Code hérité retiré** :
  - `legacyLocalPoints`, qui effaçait les points gardés sur le téléphone avant l'US-10 : c'est fait sur les deux iPhones ;
  - la traduction de `family_not_found`, que la base ne lève plus depuis l'US-29.

## Conséquences

- Une nouvelle requête s'écrit en quelques lignes : `request(() => …, (data) => parse(schema, data))`.
- Un nouveau message levé par une fonction SQL doit être ajouté à la table `…_RAISED` d'un dépôt, ou à `GUARD_MESSAGES` : sinon le test de contrat échoue.
- Le dépôt de connexion (`authRepository`) garde sa propre traduction, car Supabase Auth répond avec des codes et des statuts, pas des messages SQL. Il rend quand même un `Result`.
