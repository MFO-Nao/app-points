# 0032 · Les routines

- Statut : acceptée
- Date : 2026-12-18

## Contexte

Les parents veulent installer de petites habitudes qui reviennent : « la routine du soir », avec quelques tâches à cocher, qui apparaît chaque soir de 19 h à 21 h et rapporte des points une fois finie (itération 16, US-44 à US-46).

## Décision

### Préparer une routine (US-44)

- Une table `routines` garde chaque routine d'un enfant : un nom (1 à 30 caractères), une image parmi 12 pictogrammes, 1 à 8 gestes ordonnés (1 à 40 caractères chacun), les jours où elle revient, une heure de début et une heure de fin, et les points qu'elle rapporte.
- Les jours sont un masque de bits (lundi = 1 … dimanche = 64) ; les heures, des minutes depuis minuit, au quart d'heure, le même jour, la fin après le début. Une routine qui passe minuit est hors périmètre.
- Les heures se lisent sur l'horloge du téléphone : une famille vit dans un seul fuseau, et la routine du soir doit apparaître à 19 h chez elle, même pendant un voyage.
- Valeurs de jeu dans `game.ts` : la liste des images (`ROUTINE_ICONS`, la première par défaut), le maximum de routines par enfant (`MAX_ROUTINES`), de gestes (`MAX_ROUTINE_TASKS`), et les heures proposées pour une nouvelle routine. Les points suivent ceux d'un don. `check:config` change ces valeurs, sauf les images, que la base connaît.
- Limites tenues par la base, qui ne sont pas des valeurs de jeu : 20 routines par enfant et 20 gestes par routine, 1 000 points au plus, et la liste des 12 images (un test vérifie qu'elle est celle du jeu).
- Les images sont des SVG en aplats dessinés dans `src/components/routine/RoutineIcon.tsx` (maquette `docs/reference/routines.html`). Elles sont décoratives pour VoiceOver : le nom dit ce qu'est la routine. Dans le choix de l'image, chaque bouton porte le nom de son image.
- RLS : les deux parents lisent, créent, modifient et suppriment les routines de leur famille, et seulement elles. L'enfant, la famille et l'auteur ne changent jamais. Les routines partent avec leur enfant (remise à zéro, dernier compte supprimé).
- Modifier une routine s'applique tout de suite. La base note quand ses gestes changent (`tasks_changed_at`) : les cases cochées ce jour-là avant le changement seront oubliées (US-45). Supprimer une routine demande une confirmation et garde les points déjà gagnés.
- Synchronisation : Realtime annonce les routines créées, modifiées et supprimées ; `routinesStore` relit la liste après une rafale, comme les missions (ADR 0027).
- Interface : un bouton « Routines » sur la page de l’enfant ouvre une feuille avec la liste (nom, jours, heures, nombre de gestes, points) et « Nouvelle routine ». Toucher une routine l’ouvre pour la modifier. La feuille rouvre toujours sur la liste, sans rien garder d'une saisie abandonnée.

### Faire sa routine (US-45)

- Une case cochée est une ligne de `routine_ticks` : la routine, le jour du téléphone (« 2026-12-18 ») et le numéro du geste. Décocher supprime la ligne. La clé (routine, jour, geste) fait qu'un geste coché sur les deux téléphones ne compte qu'une fois.
- La base accepte le jour du téléphone à un jour près du sien, quel que soit le fuseau, refuse un geste que la routine n'a pas, et efface les cases des jours plus anciens : la table reste petite. Changer les gestes d'une routine efface ses cases (`routines_forget_ticks`).
- Ce qui est affiché se **dérive** de l'heure du téléphone par des fonctions pures (`isShowing`, `showingRoutines`, `nextRoutineChange`, `tickedIndexes` dans `src/domain/routine.ts`). Aucune tâche planifiée : la carte apparaît et disparaît d'elle-même, car l'écran relit l'heure juste après le prochain début ou la prochaine fin (`useNow`), et à minuit. À la fin, les cases non cochées restent en base sans rien dire ; le lendemain est un autre jour.
- Une case se coche tout de suite à l'écran, puis s'enregistre ; si l'envoi échoue, elle se décoche et un message le dit.
- La carte est sous la créature, œuf compris, et reste visible pendant le sommeil. Plusieurs routines s'empilent, la plus proche de sa fin en haut. Les cases sont des cases à cocher natives de 44 px : VoiceOver lit le geste et son état, puis « 2 gestes faits sur 4 ». L'accueil indique « Routine : 2/4 ».

### Routine terminée (US-46)

- Toute case se coche par la fonction `tick_routine(routine, jour, geste)` : l'insertion directe dans `routine_ticks` n'est plus permise. Quand c'est la dernière, la même transaction ajoute les points promis à `point_events` (catégorie `routine`, raison : le nom de la routine) et les renvoie. Ainsi, la dernière case n'est jamais cochée sans ses points : si l'envoi échoue, rien n'est enregistré, la case se décoche et un message propose de réessayer.
- Une routine est **terminée**, un jour donné, tant que toutes ses cases sont cochées : l'état se dérive des cases, sans colonne de plus. La clé unique (`routine_id`, `routine_day`) de `point_events` donne les points une seule fois par routine et par jour, même si les deux téléphones cochent ensemble (la routine est verrouillée pendant la fonction).
- Une routine terminée garde ses cases : la base refuse de les décocher à la main (`routine_done`), et l'écran les désactive. Annuler ses points dans les 5 minutes décoche sa dernière case (déclencheur sur `point_events`), et la routine peut être finie de nouveau. Changer ses gestes efface ses cases, mais ne redonne pas de points le même jour.
- La célébration suit celle d'une mission accomplie : des étoiles jaillissent de la carte, « +10 » s'envole, la créature danse (l'œuf oscille), le son de réussite joue, et le total attend la fin de l'animation avant de monter, pour que les célébrations habituelles suivent. Avec « Réduire les animations », pas d'étoiles, et « +10 » apparaît puis s'efface sur place.
- La base ne vérifie pas les jours ni les heures de la routine, seulement le jour du téléphone à un jour près : elle ne connaît pas le fuseau de la famille. C'est l'écran qui ne montre la carte qu'à ses heures ; un appel direct d'un parent pourrait finir la routine de la veille, au plus une fois par jour, ce qui ne donne pas plus qu'un don de points.
- Jusqu'à l'heure de fin, la carte dit « Bravo Léo ! Routine du soir terminée · +10 points ». L'historique dit « Routine : routine du soir ».

## Conséquences

- Les routines ne retirent jamais de points.

## Mise à jour : l'app native (US-63)

L'app Flutter reprend les mêmes règles et les mêmes requêtes (`lib/domain/routine.dart`, `lib/data/routines_repository.dart`) : la feuille « Routines » s'ouvre depuis « ＋ », « Maintenant » montre les routines entre la mission de la bulle et les autres missions, une seule dépliée et les terminées, et la dernière case passe par `tick_routine`, qui donne les points. Les 12 pictogrammes sont redessinés en Flutter à partir des mêmes tracés. Une case se coche tout de suite à l'écran et se décoche si l'envoi échoue ; le total attend la fin des étoiles avant de monter. Le son de réussite viendra avec les sons de l'app native (US-64).
