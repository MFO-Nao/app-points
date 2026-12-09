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

L'app utilise Supabase (offre gratuite) pour la connexion par code à 6 chiffres.

1. Copier `.env.example` en `.env.local` (jamais commité) et y mettre l'URL du projet et la clé `anon` (Project Settings > API). Jamais la clé `service_role`.
2. Dans Authentication > Emails > Templates > Magic Link, afficher le code `{{ .Token }}` au lieu du lien (voir `docs/adr/0006-auth-otp.md`).
3. Dans Authentication > Providers > Email, longueur du code : 6.
4. Sur Vercel, définir les deux mêmes variables pour Production et Preview.

Les tests e2e n'appellent jamais le vrai Supabase : ils simulent ses réponses.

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
