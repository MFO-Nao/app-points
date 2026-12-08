# 0004 · Animations de la créature en CSS, sans Framer Motion

- Statut : acceptée
- Date : 2026-12-08

## Contexte

La créature doit respirer et cligner des yeux au repos, sauter avec des cœurs au toucher, et l'œuf doit osciller au lieu de sauter (US-04). Les animations doivent rester fluides sur iPhone. L'ADR 0001 prévoyait Framer Motion, qui n'était pas encore installé.

## Décision

- **Animations en CSS** (`@keyframes` dans `src/components/creature/creature.module.css`), reprises du prototype V0. Elles n'animent que `transform` et `opacity`.
- **Pas de Framer Motion pour l'instant** : aucune dépendance ajoutée. La bibliothèque anime les éléments SVG en JavaScript, image par image ; le CSS laisse ce travail au navigateur. On la réévaluera pour la célébration plein écran (US-06) si le CSS ne suffit pas.
- **`Creature` devient un composant client** avec une propriété `interactive` : la créature est alors un `<button>` (cible tactile, clavier, VoiceOver). Un toucher relance l'animation en changeant la clé React du groupe animé. Les cœurs sont ajoutés à l'état et retirés à la fin de leur animation.
- **Réduire les animations** (`prefers-reduced-motion`) : ni respiration, ni clignement, ni saut, ni oscillation ; les cœurs apparaissent en fondu, sans mouvement.
- Durées et amplitudes restent dans le CSS : elles décrivent l'apparence de l'espèce, pas des valeurs de jeu.

## Suivi

- US-06 : la célébration plein écran et l'éclosion (secousse, fissure, coquille qui s'ouvre, confettis) sont elles aussi en CSS. Framer Motion n'a toujours pas été nécessaire.

## Conséquences

- Les animations sont visibles par `document.getAnimations()` : les tests e2e prouvent qu'elles tournent et qu'elles n'animent que `transform` et `opacity`.
- La fluidité réelle sur iPhone reste à vérifier à l'œil sur l'appareil.
- Une créature non interactive (miniatures de l'accueil) respire et cligne aussi, mais ne réagit pas au toucher.
