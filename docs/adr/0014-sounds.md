# 0014 · Sons : notes jouées par le téléphone, réglage par téléphone

- Statut : acceptée
- Date : 2026-12-09

## Contexte

L'enfant doit entendre un petit son quand il touche sa créature ou qu'elle évolue (US-15). Les sons doivent être libres de droits et désactivables. Budget nul, pas de dépendance superflue.

## Décision

- **Aucun fichier audio** : les sons sont des notes jouées par le téléphone avec la Web Audio API (oscillateurs et enveloppes douces), décrites dans `src/features/sound/sounds.ts`. Rien à licencier, rien à télécharger, rien à héberger.
- **Trois sons** : un « pop » montant au toucher de la créature, une petite fanfare (do mi sol do) pour une évolution ou l'éclosion, un carillon pour un nouvel accessoire. Les célébrations jouent leur son en s'ouvrant (`CelebrationDialog`).
- **Réglage par téléphone** : « Sons » dans les réglages, activé par défaut, gardé dans le stockage local (`src/data/soundSetting.ts`). Le son dépend de l'appareil et de la situation (repas, voiture) : chaque parent choisit pour son téléphone.
- **Règle de Safari** : une page ne peut produire de son qu'après un toucher. `SoundUnlocker` démarre l'audio au premier toucher, pour que les célébrations venues de l'autre téléphone soient entendues ensuite.

## Conséquences

- Le bouton silencieux de l'iPhone coupe aussi ces sons, comme pour toute app.
- Les tests e2e remplacent l'audio du navigateur par un faux qui note les fréquences jouées.
- Changer un son, c'est changer quelques nombres dans `sounds.ts`.
