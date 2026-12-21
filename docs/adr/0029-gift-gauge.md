# 0029 · Des cadeaux sur la jauge

- Statut : acceptée
- Date : 2026-12-17

## Contexte

Les accessoires se gagnent à des paliers entre deux stades (ADR 0012), mais rien ne montrait à l'enfant qu'un cadeau approchait : la jauge ne menait qu'au stade suivant, et la garde-robe cache ce qui n'est pas encore gagné (ADR 0013). À l'âge adulte, la jauge restait pleine alors que trois accessoires restaient à gagner (US-42).

## Décision

- Les accessoires du stade en cours sont des paquets cadeaux posés sur la jauge, à leur palier : fermé (à venir), le prochain qui se dandine, ouvert avec une étoile (gagné). Un paquet ne montre jamais l'accessoire : la surprise de la garde-robe reste entière.
- `giftGauge` (`src/domain/giftGauge.ts`) dérive tout du total, des stades et des accessoires de `game.ts` : la place de chaque paquet, son état, le remplissage de la jauge et les points avant le prochain cadeau. Rien n'est stocké.
- La jauge va du seuil du stade au seuil du suivant. Au dernier stade, elle mène au dernier cadeau, puis reste pleine (« Tous les cadeaux sont gagnés ! »). L'œuf n'a pas de cadeau.
- Le texte annonce le plus proche d'abord : le prochain cadeau, puis le stade suivant. La carte de l'accueil montre les mêmes paquets, sans changer son texte.
- Les paquets sont décoratifs pour VoiceOver : la jauge lit les deux lignes. Seul le prochain paquet bouge (`transform`), immobile avec « Réduire les animations ».

## Conséquences

- Aucune nouvelle valeur de jeu : les paliers restent ceux des accessoires, et `check:config` les change avec eux.
- `progressFor` ne change pas : la jauge des cadeaux s'y ajoute, pour l'écran de la créature et la carte de l'accueil.

## Mise à jour : l'app native (US-60)

L'app Flutter reprend `giftGauge` (`lib/domain/gift_gauge.dart`) et dessine les paquets sur la jauge de l'écran de l'enfant et de la carte d'accueil (`GiftGaugeBar`). Le prochain paquet se balance comme sur le web (rotation et translation seules), immobile avec « Réduire les animations ».
