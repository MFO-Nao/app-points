# 0025 · La synchronisation hors de React

- Statut : acceptée
- Date : 2026-12-16

## Contexte

`PointsProvider` et `ChildrenProvider` contenaient la logique la plus délicate de l'app :

- l'ordre des lectures et les réponses périmées ;
- les tenues enregistrées dans l'ordre des touches ;
- Realtime et le retour au premier plan ;
- les nouveaux essais après une panne.

Seuls les tests e2e la couvraient, lents et dépendants du minutage. `set-state-in-effect` y était désactivé.

## Décision

- La logique part dans deux modules sans React, `createChildrenStore` (`src/features/children/childrenStore.ts`) et `createPointsStore` (`src/features/points/pointsStore.ts`). Ils reçoivent leurs dépôts et, pour les points, l'horloge (`Clock`, `src/features/sync/observable.ts`) et la relecture des enfants.
- Chaque store garde son état dans un `observable` (`getState`, `subscribe`). Les providers le relient à React par `useSyncExternalStore` et n'ajoutent que ce qui touche au navigateur : l'écoute de `visibilitychange`, le démarrage et l'arrêt de Realtime.
- Des tests unitaires utilisent une horloge simulée (`fakeClock`) et des réponses que le test rend quand il veut (`deferred`). Ils couvrent les cas décrits dans les commentaires :
  - une réponse ancienne n'efface pas des points plus récents ;
  - une rafale de changements entraîne une seule lecture ;
  - les enfants sont relus avant les totaux quand des points ont pu partir ;
  - une lecture en arrière-plan qui échoue garde l'affichage ;
  - les enfants illisibles sont relus plus tard ;
  - les tenues sont enregistrées dans l'ordre des touches et remises en place si elles ne le sont pas.
- Ces modules sont couverts à 100 %, comme `src/domain` (seuil dans `vitest.config.mts`).
- Le comportement ne change pas : la logique est déplacée telle quelle. `added` et `dress` lisent l'état courant du store, et non celui du dernier rendu ; les deux sont les mêmes entre deux touches. Arrêter l'écoute oublie les changements entendus, comme le faisait la fin de l'effet.

## Conséquences

- Les providers n'appellent plus `setState` dans un effet. Les deux désactivations restantes de `set-state-in-effect` (`FamilyGate`, `useFreshFamily`) sont commentées : lire la famille est un appel réseau, dont le résultat arrive après le premier rendu.
- Pour changer la synchronisation, on modifie le store et ses tests, sans navigateur. Les e2e restent là pour le parcours complet.
