# 0019 · Effacer ses données : par fonctions SQL, tout de suite, pour de bon

- Statut : acceptée
- Date : 2026-12-14

## Contexte

Un parent veut pouvoir recommencer le jeu (US-24) et quitter l'app sans rien y laisser (US-25). Jusqu'ici, rien ne s'effaçait sauf un point donné par erreur, et les points ne baissent jamais. Les données sont partagées par deux parents.

## Décision

- **Une fonction SQL `security definer`**, comme pour créer une famille (voir [0007](0007-family.md)). `reset_family()` supprime tous les enfants de la famille de l'appelant, et leurs points par cascade. Elle ne prend aucun paramètre : un parent ne peut viser que sa famille.
- **Tout ou rien** : aucun droit `delete` sur `children`. Effacer un seul enfant pourrait servir de punition, ce que le jeu interdit. La remise à zéro est la seconde exception à « les points ne baissent jamais ».
- **Suppression réelle et immédiate** : pas de corbeille ni de délai, pas de demande à traiter à la main.
- **Un mot à écrire pour confirmer** (`src/domain/confirmation.ts`) : les enfants touchent l'écran du parent, un simple bouton ne suffit pas.
- **Pas d'accord demandé à l'autre parent** : les deux parents ont les mêmes droits partout dans l'app. L'écran prévient que l'autre parent perdra aussi les enfants. Il relit la famille et les enfants à l'ouverture, pour dire vrai.
- **L'appel peut être répété sans danger** : une réponse perdue en route se redemande.
- **L'autre téléphone** reçoit la suppression des points par Realtime. Il relit alors les enfants avant les totaux, pour ne pas montrer des créatures revenues à l'œuf. Il fait de même après une coupure et au retour au premier plan, où un message a pu être perdu. Si les enfants ne peuvent pas être relus, les totaux affichés restent et l'app réessaie toutes les 5 secondes. Si aucun enfant n'avait de points, il n'y a pas de message : ils disparaissent au retour de l'app au premier plan.

## Conséquences

- Une remise à zéro ne se rattrape pas.
