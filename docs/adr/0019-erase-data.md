# 0019 · Effacer ses données : par fonctions SQL, tout de suite, pour de bon

- Statut : acceptée
- Date : 2026-12-14

## Contexte

Un parent veut pouvoir recommencer le jeu (US-24) et quitter l'app sans rien y laisser (US-25). Jusqu'ici, rien ne s'effaçait sauf un point donné par erreur, et les points ne baissent jamais. Les données sont partagées par deux parents.

## Décision

- **Deux fonctions SQL `security definer`**, comme pour créer une famille (voir [0007](0007-family.md)). `reset_family()` supprime tous les enfants de la famille de l'appelant, et leurs points par cascade. Elle ne prend aucun paramètre : un parent ne peut viser que sa famille.
- **`delete_account()`** supprime la ligne `auth.users` de l'appelant. L'adresse e-mail, les sessions et l'appartenance à la famille partent avec elle par cascade. La fonction efface aussi les lignes du parent dans le journal des connexions (`auth.audit_log_entries`), qui contient l'adresse et qu'aucune cascade n'atteint ; il est vide en production au 2026-12-14. L'API d'administration de Supabase ferait la même chose, mais demanderait la clé secrète et un serveur.
- **La famille part avec son dernier parent.** S'il en reste un, il garde les enfants, le code et tous les points ; ceux du parent supprimé n'ont plus de donneur (« Un parent » dans l'historique). Supprimer les enfants de l'autre parent en partant serait une surprise : qui veut tout effacer remet d'abord à zéro. Un verrou sur la famille évite qu'elle reste vide si les deux parents partent en même temps.
- **Tout ou rien** : aucun droit `delete` sur `children`. Effacer un seul enfant pourrait servir de punition, ce que le jeu interdit. La remise à zéro est la seconde exception à « les points ne baissent jamais ».
- **Suppression réelle et immédiate** : pas de corbeille ni de délai, pas de demande à traiter à la main.
- **Un mot à écrire pour confirmer** (`src/domain/confirmation.ts`) : les enfants touchent l'écran du parent, un simple bouton ne suffit pas.
- **Pas d'accord demandé à l'autre parent** : les deux parents ont les mêmes droits partout dans l'app. L'écran prévient que l'autre parent perdra aussi les enfants. Il relit la famille et les enfants à l'ouverture, pour dire vrai.
- **L'appel peut être répété sans danger** : une réponse perdue en route se redemande.
- **L'autre téléphone** reçoit la suppression des points par Realtime. Il relit alors les enfants avant les totaux, pour ne pas montrer des créatures revenues à l'œuf. Il fait de même après une coupure et au retour au premier plan, où un message a pu être perdu. Si les enfants ne peuvent pas être relus, les totaux affichés restent et l'app réessaie toutes les 5 secondes. Si aucun enfant n'avait de points, il n'y a pas de message : ils disparaissent au retour de l'app au premier plan.

## Écrans

- « Remettre à zéro » : `/reglages/remise-a-zero` ; « Supprimer mon compte » : `/reglages/suppression-compte`. Composants dans `src/features/account/`.

## Conséquences

- Une remise à zéro ou une suppression ne se rattrape pas.
- Les motifs écrits par le parent supprimé restent avec les points, dans l'historique de l'autre parent.
- Un parent connecté sans famille n'a pas accès aux réglages : il en crée une avant de pouvoir supprimer son compte.
- Le jeton d'un compte supprimé reste lisible jusqu'à une heure sur un autre appareil, mais ne donne plus accès à rien : il n'appartient à aucune famille.

## Mise à jour : l'app native (US-64)

- Les réglages de l'app Flutter ouvrent « Remettre à zéro » et « Supprimer mon compte » (`mobile/lib/features/account/`), avec les mêmes textes, les mêmes mots à écrire (EFFACER, SUPPRIMER) et les mêmes fonctions de la base (`reset_family`, `delete_account`) : aucune migration.
- Avant d'expliquer ce qui sera effacé, l'écran relit la famille (et, pour la remise à zéro, ses enfants) : l'autre parent a pu arriver ou ajouter un enfant.
- Un compte lié à Apple est d'abord retiré du compte Apple ([0038](0038-apple-account.md)).
- Après la suppression, l'app oublie la session sur le téléphone et l'écran de connexion dit « Ton compte est supprimé. ».
