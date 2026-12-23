# 0037 · Les touches natives : vibration, partage, icône et écran de lancement

- Statut : acceptée
- Date : 2026-12-23

## Contexte

L'app native doit se comporter comme une vraie application (US-65). Une vibration, une feuille de partage et un écran de lancement dépendent du téléphone, pas de Flutter seul.

## Décision

- **Une vibration légère** (`HapticFeedback.lightImpact`, dans Flutter, sans permission) au toucher de la créature, et quand des points enregistrés depuis ce téléphone arrivent : don, mission, routine ou soin. Rien quand l'envoi échoue, ni pour les points donnés sur l'autre téléphone. L'app n'a pas de réglage : le système coupe lui-même ces vibrations quand le parent les a coupées.
- **Le code famille part par la feuille de partage du téléphone**, avec une phrase d'invitation. Flutter n'en fournit pas : c'est la nouvelle dépendance `share_plus`, entretenue par la communauté Flutter, sans permission ni serveur. « Copier le code » reste, en secours.
- **L'œuf de l'app web reste l'icône définitive** : il ne montre aucune espèce (ADR 0017). `scripts/native-icons.mjs` le dessine depuis un seul tracé, en 1 024 pixels pour l'App Store, avec une version en silhouette que Android peut teinter.
- **L'écran de lancement montre le même œuf sur le fond crème**, sur iPhone et sur Android. Depuis Android 12, le système le dessine lui-même (`values-v31`). L'app n'a pas de mode sombre : son écran de lancement non plus.

## Conséquences

- Changer l'œuf demande de changer son tracé à quatre endroits (`EggIcon.tsx`, `egg_icon.dart`, `launch_egg.xml`, `native-icons.mjs`), puis de relancer le script et `dart run flutter_launcher_icons`.
- Ni la vibration ni l'écran de lancement ne se vérifient dans les tests : ils se regardent sur un téléphone.
