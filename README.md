# app-points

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

Contexte projet et conventions : [CLAUDE.md](CLAUDE.md). Décisions d'architecture : [docs/adr](docs/adr).
