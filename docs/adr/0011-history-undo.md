# 0011 · Historique et annulation d'un point sous 5 minutes

- Statut : acceptée
- Date : 2026-12-09

## Contexte

Un parent peut se tromper d'enfant ou de catégorie. La US-12 permet d'annuler un point donné par erreur, dans les 5 minutes, et de consulter l'historique d'un enfant. C'est la seule exception à la règle « les points ne baissent jamais ».

## Décision

- **La base fait respecter la règle** : une policy RLS `delete` n'autorise que le parent qui a donné le point, dans sa famille, tant que `given_at > now() - interval '5 minutes'`. La date vient de l'horloge de la base et ne peut pas être antidatée (ADR 0009) ; changer l'heure du téléphone ne rouvre pas la fenêtre. Pas de modification possible (`update` reste refusé).
- **Seul le parent qui a donné le point peut l'annuler** : l'autre parent ne voit pas de bouton « Annuler » sur ses lignes.
- **Une seule valeur** : `UNDO_WINDOW_MINUTES` dans `src/config/game.ts`. La migration reprend la même valeur ; un test lit la migration et vérifie qu'elles concordent.
- **Refus = « Trop tard »** : un `delete` filtré par la RLS ne supprime rien sans erreur. Le repository demande la ligne supprimée en retour et traduit « aucune ligne » en `too-late`.
- **Règle d'affichage pure** dans `src/domain/undo.ts` (`canUndo`, `undoTimeLeft`). Le bouton disparaît de lui-même à la fin de sa fenêtre (minuteur), et la base tranche en cas de doute.
- **Historique** : lu par pages de 30, le plus récent d'abord (`given_at`, puis `id`), une ligne de plus pour savoir s'il en reste (« Voir plus »). Le parent s'affiche en « Toi », « L'autre parent » ou « Un parent », jamais par son adresse e-mail.
- **Synchronisation** : Realtime n'envoie pour une suppression que l'identifiant de la ligne, sans filtre possible par famille. L'app écoute donc les suppressions sans filtre ; elles ne servent que de signal pour relire les totaux de sa famille (ADR 0010). L'historique ouvert se relit quand le total de l'enfant change.

## Conséquences

- Annuler fait baisser le total sur les deux téléphones ; la créature ne réagit qu'aux hausses.
- Un parent reçoit le signal (identifiant seul) des annulations des autres familles : il ne révèle rien et coûte une petite relecture.
- Si la fenêtre de 5 minutes change, il faut une nouvelle migration en plus de `game.ts` (le test le rappelle).

## Mise à jour : l'app native (US-59)

L'app Flutter reprend les mêmes règles : `lib/domain/undo.dart` et `lib/domain/history.dart` (miroirs de `undo.ts` et `historyLabels.ts`), et les mêmes requêtes dans `points_repository.dart`. « Historique » s'ouvre depuis l'en-tête de l'écran de l'enfant. La liste se relit à chaque relecture de la famille, après un changement sur ce téléphone ou l'autre (suivi en direct de l'US-57), même si le total ne bouge pas. Un point annulé fait baisser le total tout de suite, sans réaction de la créature ni célébration. Les dates sont écrites à la main en français, sans nouvelle dépendance.
