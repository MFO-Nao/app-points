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

## Mise à jour : l'app native (US-64)

- **Mêmes notes, toujours aucun fichier audio** : l'app Flutter décrit les mêmes notes dans `mobile/lib/features/sound/sounds.dart` et les calcule elle-même en un petit fichier WAV (16 bits, mono) au premier son joué, avec les mêmes enveloppes douces et les mêmes glissements.
- **Une dépendance** : `audioplayers` joue ces octets sur iPhone et Android. Flutter ne sait pas jouer de son seul ; c'est le paquet le plus suivi qui lit un son en mémoire, sans service ni coût.
- **Le bouton silencieux** : l'iPhone joue les sons dans la catégorie « ambient » : le bouton silencieux les coupe, et la musique d'une autre app continue. Android les joue comme des sons de jeu, sans prendre la main sur la musique.
- **Tous les sons du web** : toucher, évolution, accessoire, mission ou routine terminée, repas, caca nettoyé, coucher et réveil. Pas de déblocage au premier toucher : une app native peut jouer un son à tout moment.
- **Même réglage** : « Sons » dans les réglages, activé par défaut, gardé dans les préférences du téléphone (`mobile/lib/data/sound_setting.dart`).
