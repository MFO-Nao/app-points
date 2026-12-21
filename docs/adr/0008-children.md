# 0008 · Enfants : table par famille, couleur vérifiée par l'app, liste partagée par le layout

- Statut : acceptée
- Date : 2026-12-09

## Contexte

Chaque enfant choisit la couleur de son œuf à sa création (US-09). Les deux parents doivent voir les mêmes enfants ; une autre famille ne doit rien voir.

## Décision

- **Table `children`** (prénom, couleur, famille). La famille est remplie par la base (`default my_family_id()`) : l'app n'envoie jamais d'identifiant de famille.
- **RLS par famille** : un parent lit et ajoute les enfants de sa famille, rien d'autre. Pas de suppression en V1 ; seule la tenue (`accessories`) peut être modifiée, depuis la US-14 (ADR 0013). Droits explicites (`select`, `insert` pour `authenticated`), tests dans les deux modes de droits par défaut (voir ADR 0007).
- **La couleur n'est pas listée en SQL** : les palettes sont des valeurs de jeu, qui vivent seulement dans `src/config/game.ts`. La base exige un identifiant non vide ; l'app refuse une couleur inconnue à l'écriture et à la lecture (Zod). Conséquence : un seul enfant à la couleur inconnue fait échouer toute la liste. Ne jamais renommer ni retirer l'`id` d'une palette de `game.ts` sans migration des données de `children`.
- **Prénom** : 1 à 30 caractères, sans espaces autour (`src/domain/child.ts`, même règle en SQL).
- **Liste partagée** : `ChildrenProvider` charge les enfants une fois dans le layout `(family)` ; l'ajout d'un enfant l'insère dans la liste sans tout relire.
- **Routes** : l'accueil liste les enfants ; `/enfants/nouveau` (prénom, 6 couleurs, aperçu de l'œuf) ; `/enfants/<id>` ouvre la créature de l'enfant, lu dans l'adresse côté navigateur.
- **Points locaux par enfant** jusqu'à la US-10 : journal `eclo.pointEvents.v2` avec `childId`. Les points de la v1, donnés avant l'existence des enfants, sont laissés de côté.

## Mise à jour (US-21) : l'espèce

- **Colonne `species`**, l'espèce cachée dans l'œuf choisi. Mêmes règles que la couleur : un identifiant bien formé pour la base, une espèce de `SPECIES` (`game.ts`) pour l'app, à l'écriture et à la lecture. Ne jamais renommer ni retirer l'`id` d'une espèce sans migration des données.
- **Choix définitif** : aucun droit de modification n'est donné sur la colonne.
- **Valeur par défaut `dragon`**, pour les enfants déjà enregistrés et pour un téléphone qui n'a pas encore rechargé l'app. C'est la seule valeur de jeu écrite en SQL ; un test vérifie qu'elle existe dans `game.ts`.
- La migration s'applique avant la mise en ligne de l'app : la version précédente ignore la colonne, la nouvelle en a besoin.

## Mise à jour : l'accueil et le premier plan

- **Une carte par enfant** sur l'accueil (`ChildCard`) : la créature habillée de sa tenue, son stade, la jauge et les points restants avant le prochain stade.
- **La liste est relue au retour au premier plan**, pour voir un enfant ajouté sur l'autre téléphone (logique dans `childrenStore`, voir [0025](0025-sync-stores.md)).

## Mise à jour : l'app native (US-57)

- **La table `children` est publiée dans le temps réel de Supabase** (migration `children_realtime`) : l'app native ([0034](0034-flutter-rewrite.md)) montre en direct un enfant ajouté sur l'autre téléphone, filtré par famille, la RLS ne laissant passer que ceux de la sienne. Elle relit aussi la liste au retour au premier plan et quand la connexion revient.
- L'app web n'écoute pas cette table et garde sa relecture au premier plan : la migration ne change rien pour elle.

## Conséquences

- Un enfant ne se renomme pas et ne se supprime pas en V1 : à faire dans Supabase si besoin.
- Un deuxième parent voit un enfant ajouté par l'autre au prochain lancement de l'app, jusqu'à la synchronisation de la US-11.
- Les points restent propres à chaque téléphone jusqu'à la US-10.
