# 0009 · Points en base : une ligne par point, total calculé par la base

- Statut : acceptée ; depuis l'US-22, le parent choisit les points et écrit le motif au lieu d'une catégorie (voir [0018](0018-free-gifts.md))
- Date : 2026-12-09

## Contexte

Jusqu'à la US-10, les points vivaient dans le stockage du téléphone (ADR 0005) : changer de téléphone les perdait, et chaque parent avait ses propres totaux. Il faut une source unique, partagée par la famille, où les points ne baissent jamais.

## Décision

- **Table `point_events`**, une ligne par point donné : enfant, catégorie, points, parent (`given_by`), date (`given_at`), famille.
- **La base remplit la famille, le parent et la date** (`my_family_id()`, `auth.uid()`, `now()`). Les parents n'ont le droit d'insérer que trois colonnes : l'enfant, la catégorie et les points. Un point ne peut donc pas être antidaté, ce dont dépendra l'annulation sous 5 minutes (US-12).
- **Un point va à un enfant de sa famille** : clé étrangère `(child_id, family_id)` vers `children`.
- **RLS** : lecture et ajout pour sa famille seulement, aucune modification ; la suppression est réservée à l'annulation sous 5 minutes (US-12, ADR 0011). Testée sur PGlite dans les deux modes de droits par défaut.
- **Les points sont enregistrés avec la ligne**, tirés du barème de `game.ts` au moment du don. Changer le barème ne modifie pas ce qu'un enfant a gagné. La base ne connaît pas la liste des catégories (valeurs de jeu dans `game.ts` seulement) : elle vérifie un identifiant bien formé et des points entiers positifs.
- **Total calculé par la base** : la vue `child_points` (`security_invoker`, donc soumise à la RLS de l'appelant) somme les points par enfant. L'API renvoie au plus 1000 lignes par requête : additionner les lignes dans l'app finirait par sous-compter.
- **Enregistrer d'abord, réagir ensuite** : la feuille attend la réponse, ses boutons sont désactivés pendant l'envoi (un double toucher ne compte qu'une fois). En cas d'échec, rien n'est compté et la feuille propose de réessayer. Afficher les points avant l'enregistrement obligerait à les retirer en cas d'échec, sous les yeux de l'enfant.
- **Totaux chargés une fois** par `PointsProvider` dans le layout, puis mis à jour avec les points donnés sur ce téléphone. Les points de l'autre parent arrivent au prochain chargement, jusqu'à la synchronisation de la US-11.

## Conséquences

- Les points survivent à un changement de téléphone et sont les mêmes pour les deux parents.
- Le journal local de l'itération 1 est supprimé ; ses clés sont effacées au chargement, sans transfert.
- L'historique (US-12) lira `point_events` par enfant, page par page.
