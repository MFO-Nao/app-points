# 0030 · Un point pour chaque soin

- Statut : acceptée
- Date : 2026-12-17
- Modifie : 0028 (les soins ne donnaient aucun point)

## Contexte

Les soins (ADR 0028) ne rapportaient rien, pour qu'ils ne changent pas le jeu. Les parents veulent au contraire encourager l'enfant à s'occuper de sa créature : nourrir et nettoyer un caca doivent rapporter un petit point (US-43).

## Décision

- Nourrir et nettoyer un caca rapportent chacun `CARE_POINTS` (1), une valeur de jeu de `game.ts`. Dormir ne rapporte rien.
- Le point est une ligne de `point_events` écrite par `feed` et `clean_poop`, dans la même opération que le repas ou le nettoyage : un repas refusé (ventre plein) ou un caca déjà nettoyé ne rapporte rien, même quand les deux téléphones touchent en même temps. Les catégories sont `meal` et `poop`, sans raison écrite ; l'historique les nomme « A mangé » et « A nettoyé un caca ».
- L'app envoie la valeur, que la base borne entre 0 et 10 (même principe que la durée du repas). Une ancienne version de l'app, qui n'envoie rien, ne donne aucun point.
- Ces points ne s'annulent jamais : la règle d'annulation de la base exclut `meal` et `poop`, et l'historique n'affiche pas « Annuler ». Le repas ou le caca ne reviendrait pas.
- Le total compte le point tout de suite, mais l'écran attend la fin du soin (le repas, le caca qui s'envole) pour le montrer, comme pour une mission (ADR 0027) : un « +1 » monte au-dessus de la créature, puis le total, le saut de joie et une éventuelle célébration arrivent.

## Conséquences

- Les limites des soins bornent les points : un repas par durée de satiété et un caca par repas, tenus par la base ; au plus deux points par repas. Que seuls les derniers cacas apparus se nettoient, c'est l'app qui l'assure (`visiblePoops`) : un appel direct à l'API pourrait nettoyer un caca pas encore apparu, sans gagner plus qu'un parent ne peut déjà donner.
- Les points ne baissent toujours jamais, et aucun soin oublié n'en retire.
- `check:config` change aussi `CARE_POINTS`.

## Mise à jour : l'app native (US-62)

L'app Flutter donne le même point par soin (`carePoints` de `game.dart`, miroir de `game.ts`), passé aux mêmes fonctions de la base, qui tiennent les limites. Le total affiché attend la fin du repas ou du nettoyage, comme sur l'app web, pendant que le « +1 » monte au-dessus de la créature.
