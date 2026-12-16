# 0026 · `check:config` calcule ses valeurs

- Statut : acceptée
- Date : 2026-12-16
- Complète l'ADR 0015

## Contexte

`scripts/check-config.mjs` prouve que le jeu se règle depuis `game.ts` seul : il remplace les valeurs de jeu, puis rejoue les types, les tests unitaires et les e2e. Mais :

- il gardait une liste de 16 seuils de remplacement, à mettre à jour à chaque accessoire ajouté ;
- il réécrivait `game.ts` avec des expressions régulières, que l'US-26 avait déjà cassées (`satisfies`) ;
- il laissait un build compilé avec les valeurs de test.

## Décision

- **Les valeurs sont calculées** (`scripts/retune.mjs`). Chaque seuil de `STAGES` et `ACCESSORIES` passe par f(x) = ⌊3x/4⌋ + 1, et 0 reste 0. f est strictement croissante, donc les règles de `game.test.ts` restent vraies : ordre, accessoires entre deux stades, accessoires après l'adulte. Le maximum de points par don, le départ du curseur et le moment où l'œuf se fissure prennent aussi d'autres valeurs. Ajouter ou retirer un accessoire ou un stade ne demande aucun changement du script.
- **`game.ts` est lu avec l'analyseur de TypeScript** (déjà installé), et seuls les nombres sont réécrits. Si le fichier change de forme (liste introuvable, seuil qui n'est pas un nombre, valeur qui ne changerait pas), le script échoue avant tout test, avec un message qui dit quoi corriger.
- **`game.ts` est toujours remis en place** :
  - le vrai fichier est gardé dans `game.ts.check-config-backup` pendant le contrôle ;
  - il est remis en fin de contrôle, en cas d'erreur, et à l'interruption (Ctrl+C) ;
  - si le contrôle est tué net, le lancement suivant le remet d'abord en place, mais seulement si `game.ts` porte encore les valeurs de test. S'il a été remis ou modifié depuis, il est gardé et la vieille copie supprimée (`recovery`, testée) ;
  - sur Ctrl+C, la commande en cours s'arrête aussi : le script remet aussitôt `game.ts`, attend la fin de cette commande, supprime `.next`, qui peut contenir les valeurs de test, et s'arrête. Les commandes sont lancées sans attendre leur fin (`spawn`), sinon le signal ne serait traité qu'après toutes les étapes. Elles ne reçoivent aucune entrée : sous Windows, cmd.exe resterait sinon bloqué sur « Terminer le programme de commandes (O/N) ? », avec `game.ts` aux valeurs de test.
    Le fichier modifié commence par une ligne repère, et le hook pre-commit (`scripts/guard-game-values.mjs`) refuse un `game.ts` qui la contient.
- **Le build est refait avec les vraies valeurs** à la fin. S'il échoue, `.next` est supprimé.
- Les tests du calcul (`scripts/retune.test.mjs`) tournent avec `npm test`.

## Conséquences

- La preuve reste la même : types, tests unitaires, build et e2e passent avec d'autres valeurs.
- Un seuil de 1 à 4 resterait le même avec f : le script le refuse plutôt que de ne rien prouver.
- `check:config` dure un build de plus (environ 40 s), le prix d'un poste laissé propre.
