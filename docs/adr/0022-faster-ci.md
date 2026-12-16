# 0022 · CI en tâches parallèles, base de test copiée

- Statut : acceptée
- Date : 2026-12-16

## Contexte

La CI prenait environ 11 minutes, en une seule tâche (mesure du 2026-12-15) :

- tests unitaires : 130 s ;
- tests e2e : 159 s ;
- `check:config` : 266 s.

Les tests de la base (`supabase/tests`) reconstruisaient un Postgres complet pour chaque test, en rejouant toutes les migrations : environ une seconde par test, et plus de 10 s par test sous couverture sur un portable.

## Décision

- **Base de test copiée.** `createDatabase` construit, une fois par fichier de test et par mode de droits, une base avec toutes les migrations, puis en garde une image (`dumpDataDir`). Chaque test part d'une copie neuve de cette image (`loadDataDir`), ce qui prend environ 150 ms au lieu d'une seconde. Les tests qui n'appliquent qu'une partie des migrations, pour vérifier ce qu'une migration fait aux données existantes, construisent toujours leur base eux-mêmes. Le délai de 30 s ajouté en US-28 (`hookTimeout`) est retiré.
- **Quatre tâches en parallèle** dans `.github/workflows/ci.yml` :
  - qualité (format, lint, types, build) ;
  - tests unitaires ;
  - tests e2e ;
  - valeurs de jeu (`check:config`).
- **Une tâche finale garde le nom exigé par la protection de `main`** (« Lint, types, tests, build »). Elle attend les quatre autres et échoue si l'une d'elles a échoué, a été annulée ou n'a pas tourné. La protection de `main` n'a donc pas à changer : la fusion reste bloquée au moindre échec.

## Conséquences

- La durée de la CI est celle de la tâche la plus longue (`check:config`), au lieu de la somme de toutes les tâches.
- Chaque tâche installe ses dépendances (`npm ci`, avec le cache npm), et les deux tâches de navigateur installent WebKit : un peu plus de minutes consommées, mais gratuites pour un dépôt public.
- Ajouter une tâche demande de l'ajouter aussi à la liste `needs` de la tâche finale.
