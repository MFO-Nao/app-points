# Éclo

Web app familiale (PWA pour iPhone) : les parents donnent des points à leurs enfants pour leurs bons comportements, et chaque enfant fait grandir une créature virtuelle.

## Démarrer

Prérequis : Node.js 24 ou plus récent.

```bash
npm install
npx playwright install webkit   # une seule fois, pour les tests e2e
npm run dev
```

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
