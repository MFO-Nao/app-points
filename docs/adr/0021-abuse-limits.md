# 0021 · Limites contre les abus, tenues par la base

- Statut : acceptée
- Date : 2026-12-15

## Contexte

L'analyse de sécurité du 2026-12-15 relève trois usages anormaux que rien n'arrête :

- `join_family` accepte un nombre illimité d'essais. Le code compte 6 caractères parmi 31, soit environ 887 millions de combinaisons. Un compte qui essaierait des codes en boucle finirait par entrer dans une famille où il reste une place, et y verrait les prénoms des enfants.
- Un parent connecté peut ajouter des enfants sans limite.
- Le maximum de points par don n'est vérifié que par l'app. Un appel direct à l'API pourrait envoyer 2 milliards de points et faire déborder le total d'un enfant (`sum()::integer`), ce qui casserait l'écran de sa famille.

## Décision

- **Les essais ratés sont comptés par la base**, dans la table `family_join_failures` : une ligne par code inconnu, avec le compte et l'heure.
  - RLS activée, aucun droit pour `anon` ni `authenticated` : seule `join_family()` (`security definer`) la lit et l'écrit.
  - Après **10 codes inconnus en une heure**, `join_family` lève `too_many_attempts` pour tout code, même le bon, jusqu'à ce que l'heure soit passée.
  - Les appels d'un même compte passent l'un après l'autre (`pg_advisory_xact_lock` sur le compte, jusqu'à la fin de la transaction). Sans ce verrou, un script qui enverrait beaucoup d'appels à la fois verrait le même compte d'essais dans chacun, et dépasserait les 10 essais. PGlite n'a qu'une connexion : ce cas n'est pas testable, d'où ce commentaire dans la migration.
  - Seuls les codes inconnus comptent. Le bon code, une famille complète ou un parent déjà dans une famille ne comptent pas.
  - Les essais de plus d'un jour sont effacés à chaque nouvel échec. Ceux d'un compte supprimé partent avec lui (`on delete cascade`).
  - Le compte est la bonne unité : les inscriptions sont fermées (voir [0020](0020-security-headers.md)), et la base ne connaît pas l'adresse IP.
- **Un code inconnu ne lève plus d'erreur : `join_family` ne renvoie aucune famille.** Lever une erreur annulerait la transaction, et l'essai compté avec elle : Postgres n'a pas de transaction autonome. L'app voit qu'aucune famille n'est renvoyée et affiche « Aucune famille avec ce code », même pour un parent qui a déjà une famille. Une ancienne version de l'app encore ouverte affiche alors « Un problème est survenu », un cas rare et sans danger.
- **20 enfants au plus par famille**, vérifié par un déclencheur `before insert` sur `children`, qui lève `too_many_children`. Le déclencheur verrouille la ligne de la famille, pour que deux parents qui ajoutent un enfant en même temps passent l'un après l'autre.
- **Un don vaut au plus 1 000 points en base** (contrainte `point_events_points_cap`).
- **Ce sont des limites techniques, pas des valeurs de jeu.** Elles vivent dans la migration, loin au-dessus de l'usage normal. `MAX_POINTS_PER_GIFT` reste dans `game.ts`, et un test PGlite vérifie qu'il reste sous le plafond de la base. Changer ces limites demande une nouvelle migration.
- Les messages : « Trop d'essais. Réessaie dans une heure. » et « La famille a déjà 20 enfants : impossible d'en ajouter un autre. »

## Conséquences

- La recherche d'un code par essais successifs passe d'illimitée à 240 essais par jour et par compte. Avec les inscriptions fermées, il n'y a plus de nouveaux comptes pour multiplier ces essais.
- Un parent qui se trompe 10 fois de suite attend une heure. L'autre parent peut lui renvoyer le code avec « Partager le code ».
- Les familles, enfants et points existants ne changent pas : aucune donnée ne dépasse les limites.
