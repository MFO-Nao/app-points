# Éclo

Web app familiale (PWA pour iPhone) : les parents donnent des points à leurs enfants pour leurs bons comportements, et chaque enfant fait grandir une créature virtuelle.

## Démarrer

Prérequis : Node.js 24 ou plus récent.

```bash
npm install
npx playwright install webkit   # une seule fois, pour les tests e2e
npm run dev
```

## Supabase

L'app utilise Supabase (offre gratuite) pour la connexion par code à 6 chiffres et les données de la famille.

1. Copier `.env.example` en `.env.local` (jamais commité) et y mettre l'URL du projet et la clé `anon` (Project Settings > API). Jamais la clé `service_role`.
2. Dans Authentication > Emails > SMTP Settings, brancher un SMTP personnalisé (par exemple Gmail, `smtp.gmail.com`, port 587, avec un mot de passe d'application Google) : Supabase n'autorise la modification des modèles qu'à cette condition.
3. Dans les modèles « Confirm sign up » et « Magic link or OTP », afficher le code `{{ .Token }}` au lieu du lien (voir `docs/adr/0006-auth-otp.md`).
4. Dans Authentication > Sign In / Providers > Email, longueur du code (Email OTP length) : 6.
5. Sur Vercel, définir les deux mêmes variables pour Production et Preview.
6. Appliquer les migrations SQL (`supabase/migrations`) : `npx supabase login`, `npx supabase link --project-ref <id du projet>`, puis `npx supabase db push`.

Les tests e2e n'appellent jamais le vrai Supabase : ils simulent ses réponses. Les migrations et les règles RLS sont testées sur un Postgres qui tourne dans Node (PGlite, `supabase/tests`), avec `npm test`.

## Contrôles

```bash
npm run lint
npm run typecheck
npm test            # tests unitaires + couverture
npm run test:e2e    # tests de bout en bout
npm run build
```

## Déploiement

Production : https://app-points.vercel.app

Vercel déploie automatiquement : chaque push sur `main` met à jour la production, et chaque pull request reçoit une URL d'aperçu (lien posté par Vercel sur la PR).

Pour lancer les tests e2e contre une URL déployée plutôt qu'en local :

```powershell
$env:PLAYWRIGHT_BASE_URL = "https://<url-vercel>"; npm run test:e2e
```

Contexte projet et conventions : [CLAUDE.md](CLAUDE.md). Décisions d'architecture : [docs/adr](docs/adr).
