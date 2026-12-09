# 0006 · Connexion par code à 6 chiffres, session côté navigateur

- Statut : acceptée
- Date : 2026-12-08

## Contexte

Les parents se connectent avec leur e-mail, sans mot de passe (US-07). Un lien magique ne convient pas : ouvert depuis Mail, il connecterait Safari, pas l'app installée, qui a son propre stockage. La session doit rester ouverte après fermeture de l'app.

## Décision

- **Supabase Auth, code OTP à 6 chiffres** (`signInWithOtp` puis `verifyOtp` de type `email`). Le modèle d'e-mail « Magic Link » de Supabase est remplacé par un e-mail qui affiche `{{ .Token }}`. Le champ du code utilise `autocomplete="one-time-code"` pour que iOS propose le code reçu.
- **Session côté navigateur** avec `@supabase/supabase-js` (nouvelle dépendance) : stockée dans l'app installée et rafraîchie automatiquement. Les pages restent statiques ; `AuthGate` affiche l'écran de connexion ou l'app. Pas de `@supabase/ssr` ni de `proxy.ts`, inutiles tant qu'aucune page n'est rendue par le serveur pour un utilisateur.
- **Clé `anon` seule** côté client (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, voir `.env.example`). La protection des données repose sur les règles RLS (à partir de la US-08), jamais sur le secret de la clé. La clé `service_role` n'est jamais utilisée par l'app.
- **Couches** : seul `src/data` parle à Supabase (`supabaseClient.ts`, `authRepository.ts`) ; les règles de saisie (format de l'e-mail et du code) sont des fonctions pures de `src/domain/auth.ts`.
- **Tests sans vrai e-mail** : les tests e2e interceptent les appels à Supabase Auth (`e2e/support/auth.ts`). La CI utilise une URL Supabase fictive.

## Conséquences

- Les e-mails partent par un SMTP personnalisé (Gmail avec un mot de passe d'application) : Supabase n'autorise la modification des modèles qu'avec un SMTP personnalisé. Gmail suffit pour quelques codes par jour ; un service d'envoi dédié demanderait un nom de domaine.
- Tout e-mail peut créer un compte, sans accès à aucune donnée tant qu'il n'appartient à aucune famille. Les inscriptions pourront être désactivées dans Supabase une fois les comptes des parents créés.
- La réception réelle du code et la persistance dans l'app installée se vérifient à la main sur iPhone.

## Suite (US-09) : délai maximal des requêtes

Un navigateur n'abandonne jamais seul une requête bloquée. Si le renouvellement de session reste en attente (veille, réseau perdu, onglet en arrière-plan), toutes les requêtes Supabase suivantes l'attendent : un bouton restait sur « Création… » sans fin. Le client Supabase reçoit donc un `fetch` qui abandonne après 15 s (`src/data/fetchWithTimeout.ts`) : l'app affiche « Pas de connexion » et « Réessayer » fonctionne.
