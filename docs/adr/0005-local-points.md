# 0005 · Points en local : journal dans le stockage du téléphone, validé par Zod

- Statut : remplacée par l'ADR 0009 (US-10)
- Date : 2026-12-08

## Contexte

L'itération 1 doit montrer la mécanique aux enfants sans backend (US-05) : donner des points par catégorie, voir la jauge monter et la créature changer de stade, et retrouver les points en rouvrant l'app. Supabase n'arrive qu'à l'itération 2 (US-10).

## Décision

- **Journal plutôt que total** : `src/data/localPointsRepository.ts` garde une ligne par point donné (catégorie, points, date) dans `localStorage`, sous la clé `eclo.pointEvents.v1`. C'est la forme de la future table `point_events` ; le total, le stade et la jauge en sont dérivés, jamais stockés.
- **Pas de retrait** : le repository n'offre aucune fonction pour enlever des points. L'annulation sous 5 minutes viendra avec la US-12.
- **Règles de jeu pures** dans `src/domain/progress.ts` (`totalPoints`, `stageFor`, `progressFor`), qui reçoivent les stades en paramètre et sont couvertes à 100 %.
- **Zod** (nouvelle dépendance, gratuite) valide ce qui est relu du stockage. Des données corrompues ou d'un format inconnu donnent un journal vide plutôt qu'un plantage. Zod servira ensuite aux frontières de Supabase.
- **Lecture côté navigateur seulement** avec `useSyncExternalStore` : le serveur ne connaît pas les points, l'écran attend leur lecture au lieu d'afficher brièvement un œuf à 0 point.

## Conséquences

- Les points vivent dans un seul navigateur : Safari et l'app installée ont chacun leur stockage, et iOS peut l'effacer après 7 jours sans ouverture de l'app. Acceptable pour tester la mécanique, pas pour l'usage réel.
- La US-10 remplacera ce repository par un repository Supabase de même forme, puis supprimera le stockage local.
- La créature locale est menthe en attendant le choix de couleur (US-09).

## Suite (US-09)

Le journal passe en `eclo.pointEvents.v2` : chaque point porte le `childId` de l'enfant. Les points de la v1 sont laissés de côté (voir ADR 0008).

## Suite (US-10)

Remplacée par l'ADR 0009 : les points sont dans la table `point_events` de Supabase. Le journal local est supprimé et ses clés sont effacées du téléphone, sans transfert (points de test de l'itération 1).

Le code qui effaçait ces clés (`legacyLocalPoints`) est retiré à son tour en US-32 (ADR 0024) : elles sont effacées des deux iPhones.
