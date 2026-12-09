# 0010 · Synchronisation : Supabase Realtime, puis relecture des totaux

- Statut : acceptée
- Date : 2026-12-09

## Contexte

Les deux parents donnent des points chacun sur son iPhone. Un point donné d'un côté doit apparaître de l'autre en moins de 5 secondes, app ouverte (US-11). Une PWA iOS est mise en pause en arrière-plan : sa connexion tombe, et ce qui arrive pendant la pause est perdu.

## Décision

- **Supabase Realtime** : `point_events` est dans la publication `supabase_realtime`. Realtime applique la RLS, chaque parent ne reçoit que les points de sa famille ; un filtre `family_id` réduit en plus le trafic. Aucun service ni dépendance en plus (offre gratuite).
- **Le message sert de signal, pas de donnée** : à chaque changement, l'app relit les totaux (vue `child_points`, une petite requête), une seule fois pour une rafale de messages (300 ms). Rien n'est additionné à partir du message, donc un point donné sur ce téléphone n'est jamais compté deux fois, et les annulations de la US-12 suivront sans rien changer.
- **Rattrapage** : relecture quand la connexion Realtime s'établit ou se rétablit, et quand l'app revient au premier plan (`visibilitychange`). Une relecture en arrière-plan qui échoue garde les totaux affichés.
- **Pas de retour en arrière** : chaque lecture et chaque point donné reçoivent un numéro ; une réponse n'est affichée que si rien ne s'est passé depuis son envoi. Une lecture partie avant un point donné ici ne peut pas le faire disparaître.
- **La créature réagit à toute hausse de son total**, d'où qu'elle vienne : saut et cœurs, célébration si un seuil est franchi. L'enfant qui regarde voit la même chose quel que soit le téléphone qui a donné les points.

## Conséquences

- Les deux téléphones montrent les mêmes totaux, en direct quand l'app est ouverte et dès son retour au premier plan sinon.
- Les tests e2e simulent Realtime avec `page.routeWebSocket` (protocole Phoenix de realtime-js 2) ; le vrai délai entre deux appareils se vérifie à la main.
- Un enfant ajouté par l'autre parent n'apparaît qu'au prochain lancement (hors périmètre de la US-11).
