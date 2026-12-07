# 0001 · Stack technique et garde-fous qualité

- Statut : acceptée
- Date : 2026-12-07

## Contexte

Web app familiale utilisée par deux parents sur iPhone. Contraintes : budget de 0 €, pas de compte développeur Apple, synchronisation en temps réel entre deux téléphones, un seul développeur qui pilote Claude Code story par story. Le code doit rester propre en grandissant.

## Décision

**Application**

- **Next.js (App Router) + TypeScript strict + Tailwind CSS**, installée comme PWA sur l'écran d'accueil de l'iPhone. Une seule base de code, pas d'App Store, déploiement instantané.
- **Framer Motion + SVG paramétrique** pour la créature : coût nul, cohérence entre les stades, animations natives sur `transform` et `opacity`.
- **Supabase** (offre gratuite) : Auth par code OTP à 6 chiffres (pas de lien magique, car une PWA iOS ne partage pas sa session avec Safari), Postgres avec RLS, Realtime pour la synchronisation.
- **Vercel** (offre Hobby) : déploiement à chaque push, aperçu par branche à tester sur iPhone.

**Architecture en trois couches**

- `src/domain` : fonctions pures, sans React ni Supabase, couvertes à 100 %.
- `src/data` : seul point de contact avec Supabase.
- `src/app`, `src/features`, `src/components` : interface.
- Frontières vérifiées par la règle ESLint `no-restricted-imports` (native, sans plugin).

**Garde-fous**

- `@tailwindcss/turbopack`, installé par défaut par create-next-app avec Next.js 16 : plugin officiel de Tailwind qui compile le CSS directement dans Turbopack, sans chaîne PostCSS.
- Prettier (avec tri des classes Tailwind) et ESLint (config Next.js + `eslint-config-prettier`).
- Hook pre-commit Husky + lint-staged : formatage et lint des fichiers indexés, puis vérification des types.
- Vitest pour le domaine, avec seuil de couverture de 100 % sur `src/domain`.
- Playwright sur WebKit avec un profil iPhone, le moteur de Safari étant le seul qui compte pour cette app.
- GitHub Actions : format, lint, types, tests unitaires, build, tests e2e, à chaque pull request et sur `main`.
- Dépôt GitHub **public** : la protection de branche (fusion bloquée si la CI échoue) n'est gratuite que sur un dépôt public. Conséquence : aucun secret ni donnée personnelle dans le dépôt ; les secrets restent dans `.env.local` et dans les variables Vercel.

## Conséquences

- Tout tient sur des offres gratuites. Le projet Supabase gratuit se met en pause après une longue inactivité ; un usage quotidien suffit à l'éviter.
- Les règles de jeu sont testables sans interface, et la couche de données peut changer sans toucher au domaine.
- Chaque commit coûte quelques secondes (typecheck dans le hook), en échange d'une `main` toujours verte.
- Next.js 16 diffère des versions plus anciennes : la doc embarquée dans `node_modules/next/dist/docs/` fait foi (voir `AGENTS.md`).
