# 0002 · PWA installable : manifeste et icônes générés par code

- Statut : acceptée
- Date : 2026-12-08

## Contexte

L'app doit s'ajouter à l'écran d'accueil de l'iPhone avec son nom et son icône, et s'ouvrir sans les barres de Safari (US-02). Budget de 0 €, pas de nouvelle dépendance si possible, et une identité visuelle qui reste cohérente avec la créature.

## Décision

- **Manifeste** généré par `src/app/manifest.ts` (convention Next.js) : nom « Éclo », `display: "standalone"`, `start_url: "/"`, couleurs crème, icônes 192 et 512 px, plus une variante « maskable » dont l'œuf reste dans la zone sûre de 80 %.
- **Icônes générées par code** avec `ImageResponse` de `next/og` (inclus dans Next.js) à partir d'un seul composant, `src/components/brand/EggIcon.tsx` : l'œuf tacheté du prototype sur fond crème, en aplats. `src/app/icon.tsx` produit l'icône d'onglet (32 px) et celles du manifeste ; `src/app/apple-icon.tsx` produit l'icône d'écran d'accueil iOS (180 px). Elles sont prérendues au build.
- **Réglages Apple** via `metadata.appleWebApp` dans le layout : mode app, titre sous l'icône, barre d'état par défaut.
- Nom de l'app et couleurs de l'interface centralisés dans `src/config/theme.ts`, recopiés dans `globals.css` (Tailwind ne lit pas le TypeScript).

## Hors périmètre

- Pas de service worker ni de mode hors ligne : iOS n'en a pas besoin pour installer l'app, et le critère ne le demande pas.
- Pas d'écrans de démarrage (`startupImage`) : iOS affiche la couleur de fond au lancement.
- Pas de barre d'état transparente (`black-translucent`), qui imposerait de gérer les zones de sécurité de l'écran.

## Conséquences

- Aucun fichier image à maintenir ni à régénérer, rien dans `public/` : changer la couleur ou le dessin de l'œuf se fait dans le code, et toutes les tailles suivent.
- Next.js 16 émet `mobile-web-app-capable` et non l'ancienne balise `apple-mobile-web-app-capable`. Les iPhone récents (iOS 16.4 et plus) s'appuient sur le `display: "standalone"` du manifeste ; les très anciennes versions d'iOS pourraient ouvrir l'app dans Safari.
- iOS met en cache l'icône d'un raccourci déjà ajouté : après un changement d'icône, il faut supprimer le raccourci et le rajouter.
