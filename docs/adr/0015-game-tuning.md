# 0015 · Régler le jeu depuis un seul fichier, et le prouver

- Statut : acceptée
- Date : 2026-12-09

## Contexte

Après deux semaines d'usage, les parents voudront peut-être accélérer ou ralentir le rythme (US-17). Il faut pouvoir changer les seuils et les points par catégorie dans `src/config/game.ts`, sans toucher au reste du code. Une règle écrite ne suffit pas : une valeur recopiée en dur (dans l'interface ou dans un test) passerait inaperçue tant que les valeurs ne changent pas.

## Décision

- **Une seule source** : stades, accessoires, catégories et palettes vivent dans `game.ts`. Le stade et les accessoires débloqués sont dérivés du total, donc rien en base ne dépend des seuils. Seule la fenêtre d'annulation (5 minutes) est aussi dans une migration, car la base l'applique.
- **Une preuve automatique** : `npm run check:config` (`scripts/check-config.mjs`) remplace tous les seuils et points de `game.ts` par d'autres valeurs (éclosion à 20, accessoires ailleurs, catégories à 5, 10 et 20 points), lance le contrôle des types, les tests unitaires et les tests e2e, puis remet le fichier tel quel, même en cas d'échec ou d'interruption.
- **Dans la CI** : la vérification tourne en dernier sur chaque pull request.
- **Tests écrits d'après la config** : les tests lisent les valeurs dans `game.ts` (par exemple « du premier au dernier accessoire ») au lieu de les recopier.
- **Accessoires alignés** sur le tableau de référence du backlog : 60, 100, 200, 280, 500 et 650 points.

## Mise à jour (US-22)

Les points par catégorie n'existent plus : le maximum par don (`MAX_POINTS_PER_GIFT`) les remplace dans `game.ts` et dans les valeurs essayées par `check:config` (35 au lieu de 50). L'US-23 y ajoute la valeur de départ du curseur, `DEFAULT_POINTS_PER_GIFT` (5 au lieu de 10).

## Conséquences

- La vérification a trouvé un test qui ne passait que parce que toutes les catégories valaient 10 points.
- Elle ajoute environ deux minutes à la CI (un second build et les tests e2e).
- En local, `CI=1 npm run check:config` laisse dans `.next` un build avec les autres valeurs : relancer `npm run build` avant `npm start`.
