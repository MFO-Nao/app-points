# 0020 · En-têtes de sécurité et réglages des comptes

- Statut : acceptée
- Date : 2026-12-15

## Contexte

L'analyse de sécurité du 2026-12-15 a relevé que la production n'envoyait aucun en-tête de protection, à part HSTS (ajouté par Vercel). L'app peut alors être affichée dans le cadre d'une page piégée. Et une faille d'injection de script (XSS), si elle apparaissait, pourrait lire la session du parent dans le stockage local et l'envoyer n'importe où. Aucune dépendance n'était surveillée. Certaines protections ne relèvent pas du code : elles se règlent dans les tableaux de bord.

## Décision

- **Les en-têtes sont construits par `src/config/security.ts`** et envoyés sur toutes les routes par `headers()` dans `next.config.ts`, icônes et manifeste compris.
- **Politique de contenu (CSP)** :
  - **Connexions** (`connect-src`) : l'app elle-même et l'adresse du projet Supabase, lue dans `NEXT_PUBLIC_SUPABASE_URL`, en HTTPS et en WebSocket (`wss:`, pour Realtime). Jamais d'adresse en dur. Une session volée par un script ne peut donc pas être envoyée ailleurs.
  - **Cadres** : `frame-ancestors 'none'` (et `X-Frame-Options: DENY` pour les anciens navigateurs). L'app ne peut pas être affichée dans une page piégée.
  - **Le reste** : `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, et polices et images servies par l'app (avec `data:` et `blob:`).
- **`'unsafe-inline'` reste permis pour les scripts et les styles**. C'est la limite principale de cette politique :
  - Next.js écrit des scripts en ligne dans les pages prérendues (les données React Server Components). Un nonce par requête rendrait toutes les pages dynamiques, sans prérendu partiel ni cache (voir `node_modules/next/dist/docs/app/guides/content-security-policy.md`). Le hachage des scripts (SRI) est expérimental et ne couvre pas les scripts en ligne.
  - La créature et la mise en page posent des attributs `style`.
  - Ce qui reste ouvert : un script injecté dans la page pourrait s'exécuter. Il ne pourrait cependant ni contacter un autre site, ni charger un script d'ailleurs. React échappe déjà tout le texte affiché, et l'app n'utilise ni `dangerouslySetInnerHTML` ni `eval`.
- **`eval` interdit en production** (`'unsafe-eval'` seulement en développement, pour React). Zod essaie `new Function` à sa première validation, et le navigateur signale une violation même si l'erreur est rattrapée. Zod est donc réglé sans `eval` (`jitless`) dans `src/data/zod.ts`, et ESLint impose cet import dans `src/data`.
- **Autres en-têtes** :
  - `X-Content-Type-Options: nosniff` ;
  - `Referrer-Policy: strict-origin-when-cross-origin` ;
  - `Permissions-Policy` qui refuse caméra, micro, position et paiement. Le presse-papiers et le partage, utilisés pour le code de la famille, restent permis.
- **`upgrade-insecure-requests` n'est pas utilisé** : tout est déjà en HTTPS (HSTS), et cette directive casserait l'app servie en HTTP sur `localhost` pour les tests.
- **Dependabot** (`.github/dependabot.yml`) propose chaque semaine les mises à jour npm (mineures et correctifs groupés) et celles des actions GitHub. Chacune passe la CI comme une pull request normale. Rien n'est fusionné automatiquement.
- **Tests** :
  - `src/config/security.test.ts` vérifie la politique ;
  - `e2e/security.spec.ts` vérifie les en-têtes sur les pages, le manifeste et les icônes. Il vérifie aussi qu'aucune violation n'est signalée pendant la connexion, un don, Realtime, une célébration, l'historique, les réglages et la démo.

## Réglages hors code (tableaux de bord, faits par un parent)

- Supabase, Authentication : inscriptions fermées une fois les deux comptes créés ; code de connexion valable 10 minutes (600 s).
- GitHub, Vercel et Supabase : double authentification sur les comptes.
- GitHub, Settings → Advanced Security du dépôt : activer « Dependabot alerts » et « Dependabot security updates ». Les failles connues sont alors signalées et corrigées par une pull request dès leur publication, sans attendre la mise à jour hebdomadaire.
- La publication sur les stores rouvre les inscriptions pour de bon ([0039](0039-publishing.md)).
- D'ici là, pour ajouter un parent : rouvrir les inscriptions le temps de sa première connexion.

## Vérifier en production

```bash
curl -sI https://app-points.vercel.app/ | grep -i -E "content-security|x-frame|nosniff|referrer|permissions"
PLAYWRIGHT_BASE_URL=https://app-points.vercel.app npx playwright test e2e/security.spec.ts
```

## Conséquences

- Tout nouveau service contacté par le navigateur doit être ajouté à `connect-src` dans `src/config/security.ts`. Sinon, le test e2e et la console le signalent.
- Une page qui utiliserait `eval` ou un cadre externe serait bloquée.
