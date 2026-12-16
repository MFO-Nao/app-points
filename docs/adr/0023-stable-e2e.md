# 0023 · Tests e2e sans instabilité

- Statut : acceptée
- Date : 2026-12-16

## Contexte

La CI relançait jusqu'à deux fois un test e2e raté, ce qui masquait les tests instables. En faisant tourner la suite à répétition sans nouvel essai, quatre causes sont apparues :

- **Attendre « le réseau au repos ».** `waitForLoadState("networkidle")` rend la main tout de suite si la page a déjà été au repos une fois. Un test pouvait donc changer les fausses données pendant la relecture que l'app fait une fois son canal Realtime ouvert : les enfants lus avant le changement, les points après. L'écran montrait alors « 0 pt » pour un enfant pas encore effacé.
- **Un état passager tenu par un délai fixe.** Pour vérifier « Effacement… » ou « Envoi… », la fausse réponse attendait 0,5 à 1 s. Une machine chargée pouvait dessiner l'état trop tard, après la réponse.
- **Trop de navigateurs à la fois.** Avec 10 workers (un par paire de processeurs sur un poste de 20), les pages WebKit dessinaient si peu d'images que Playwright attendait en vain qu'un bouton soit immobile avant de le toucher, jusqu'à la limite de 30 s, même sur un écran sans animation.
- **Des tests lourds au-delà de 30 s.** La page de démo dessine des centaines de créatures animées, et le parcours complet d'un œuf dure environ 10 s quand il tourne seul. À côté de 9 autres tests, ils dépassaient parfois la limite.

## Décision

- Les tests attendent ce que l'app a fait, jamais une durée :
  - `listening(fake)` attend que l'app écoute Realtime et ait fini la relecture qui suit ;
  - `readSince(fake, moment)` attend que les points aient été relus après un changement ;
  - `gate()` retient une fausse réponse jusqu'à ce que le test ait vu l'état d'attente.
- `waitForTimeout` et `networkidle` ne sont plus utilisés.
- Les tests de la démo qui ne vérifient pas une animation coupent les animations (`reducedMotion`). Les tests longs par nature le déclarent (`test.slow()`), avec la raison en commentaire.
- Playwright lance au plus 6 workers (la moitié des processeurs, comme par défaut, plafonnée). La CI, à 4 processeurs, en garde 2.
- En CI, un test qui ne réussit qu'au nouvel essai fait échouer la tâche (`failOnFlakyTests`). Le rapport le liste toujours.
- Playwright teste toujours le build de production : `npm run test:e2e` le construit d'abord, et `check:config` aussi. Le serveur de développement est trop lent pour la suite entière, et React y remonte les écrans en coulisse : un mot tapé dans « Remettre à zéro » y était parfois effacé juste après la saisie. `E2E_DEV=1` le garde possible pour essayer un test en codant.

## Conséquences

- Un échec e2e signale un vrai problème. Le corriger dans le test ou dans l'app, jamais en relançant.
- Un nouveau test qui touche aux fausses données après l'ouverture de Realtime commence par `listening(fake)`.
