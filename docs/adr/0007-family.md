# 0007 · Famille : code à 6 caractères, écriture par fonctions SQL, RLS testée sur PGlite

- Statut : acceptée
- Date : 2026-12-09

## Contexte

Les deux parents doivent partager les mêmes enfants (US-08). Le second parent rejoint la famille du premier avec un code. Chaque parent ne doit voir que les données de sa famille, et la règle doit être testée.

## Décision

- **Tables** `families` (code unique) et `family_members` (un parent appartient à une seule famille). Les futures tables (enfants, points) porteront un `family_id` et la même règle RLS.
- **Droits explicites** : les projets Supabase récents ne donnent plus les nouvelles tables aux rôles de l'API, les anciens leur donnent tout. Les migrations accordent donc `select` à `authenticated` et retirent le reste, et les tests tournent dans les deux cas.
- **Aucune écriture directe** : `insert`, `update` et `delete` sont retirés aux rôles `anon` et `authenticated`. Deux fonctions `security definer` font les écritures :
  - `create_family()` tire un code dans un alphabet sans caractères ambigus (pas de 0/O, 1/I/L), donc facile à dicter, et inscrit l'appelant ;
  - `join_family(code)` accepte le code dans n'importe quelle casse, avec espaces ou tirets, et refuse un code inconnu, une famille complète ou un parent déjà inscrit ailleurs.
- **Deux parents au plus par famille** (V1). Un inconnu qui devinerait un code ne peut pas rejoindre une famille complète.
- **Lecture par RLS** : un parent lit sa famille et ses membres, rien d'autre. `my_family_id()` lit l'appartenance sans RLS, pour éviter que la règle se lise elle-même.
- **Tests RLS sur PGlite** (`@electric-sql/pglite`, dépendance de développement) : Postgres tourne dans Node, sans Docker ni base distante. `supabase/tests/supabaseHarness.ts` reproduit ce dont les migrations dépendent (schéma `auth`, `auth.uid()`, rôles, avec ou sans les droits par défaut) ; les tests jouent les vraies migrations puis agissent comme différents parents. Ils tournent avec `npm test`, donc en CI.
- **Migrations avec la CLI Supabase** (`supabase`, dépendance de développement) : `npx supabase migration new <nom>` les crée, `npx supabase db push` les applique au projet lié.
- **Interface** : `AuthGate` puis `FamilyGate` dans le layout `src/app/(family)/layout.tsx`, partagé par l'accueil et `/reglages`, pour charger la famille une seule fois. Les réglages affichent le code (avec partage iOS) et « Se déconnecter ».

## Conséquences

- Pas de changement de famille en V1 : à faire à la main dans Supabase si besoin. Un parent quitte sa famille en supprimant son compte (voir [0019](0019-erase-data.md)).
- Le harnais PGlite imite Supabase sans l'être : une différence de comportement resterait invisible aux tests. La migration est aussi vérifiée sur le vrai projet avant la fusion.
- Les pages sous le layout ne sont pas dans la coquille statique (les gardes s'affichent dans le navigateur) : elles exportent `instant = false`.
- L'indicateur de développement de Next.js est masqué (`devIndicators: false`) : il recouvrait le bouton du bas sur un écran d'iPhone.
