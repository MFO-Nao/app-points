# 0027 · Les missions

- Statut : acceptée
- Date : 2026-12-16

## Contexte

Les parents veulent proposer à un enfant une action précise, avec un délai et des points promis : « ranger ta chambre, en un jour, pour 20 points ». CLAUDE.md classait les missions hors V1 ; elles sont demandées explicitement (itération 12, US-36 à US-38).

## Décision

- Une table `missions` garde chaque mission : l'enfant, le texte (1 à 60 caractères, comme le motif d'un don), les points promis et la durée en minutes.
- La base fixe le début et la fin (`missions_start`) : le parent n'envoie que la durée. Un téléphone à l'heure fausse ne peut donc lancer ni une mission déjà finie, ni une mission plus longue.
- L'état d'une mission est **dérivé** de son heure de fin, jamais stocké : elle est en cours tant que la fin n'est pas passée. Rien ne doit se produire à la fin du temps (pas de tâche planifiée), et les deux téléphones voient le même état à la même heure (`src/domain/mission.ts`).
- Une mission ne retire jamais de points. Un parent peut la retirer : la ligne est supprimée, aucun point ne bouge.
- Valeurs de jeu dans `game.ts` : les durées proposées (`MISSION_DURATIONS_MINUTES`) et le maximum de missions en cours par enfant (`MAX_RUNNING_MISSIONS`). Les points promis suivent le maximum d'un don. `check:config` change aussi ces valeurs.
- Limites tenues par la base, qui ne sont pas des valeurs de jeu : 20 missions en cours par enfant, 31 jours au plus, 1 000 points au plus.
- RLS : les deux parents lisent, lancent et retirent les missions de leur famille, et seulement elles. Une mission ne se modifie pas. Les missions partent avec leur enfant (remise à zéro, dernier compte supprimé).
- Synchronisation : Realtime annonce les missions lancées et retirées. `missionsStore` relit la liste après une rafale, comme `pointsStore` (ADR 0025), et une relecture partie avant un changement fait ici est ignorée.
- Affichage : la créature présente la mission qui finit en premier dans une bulle de pensée, entourée d'un anneau qui se vide. Les autres missions sont sous la créature ; en toucher une la met dans la bulle. L'accueil indique le nombre de missions en cours. La feuille du bas est partagée avec « Donner des points » (`src/components/ui/BottomSheet.tsx`).

### Accomplir une mission (US-37)

- Le toucher de « Mission accomplie » suffit : aucun parent ne confirme, comme demandé.
- `complete_mission(id)` donne les points : une ligne de `point_events` de catégorie `mission`, avec le texte de la mission pour motif et `mission_id` pour lien. Le lien est unique, donc une mission ne rapporte qu'une fois, même touchée sur deux téléphones. La fonction refuse une mission retirée, déjà accomplie ou dont le temps est passé.
- « Accomplie » est **dérivé**, comme « en cours » : une mission est accomplie tant qu'un point la référence. Annuler ce point dans les 5 minutes la remet donc en cours, ou passée si son temps l'est, sans rien d'autre à défaire. Retirer la mission garde ses points (`on delete set null`), et l'historique les nomme encore « Mission : … » grâce à la catégorie.
- Une mission accomplie ne compte plus dans le plafond de 20 de la base.
- À l'écran, la bulle éclate en confettis et la créature danse (l'œuf se balance) pendant que le total affiché attend la fin de l'éclatement. Les points sont pourtant comptés tout de suite dans le store des points, ce qui évite de les compter deux fois si Realtime les annonce entre-temps. Avec « Réduire les animations », la bulle s'efface simplement.

### Laisser passer le temps (US-38)

- Une mission a trois états, tous **dérivés** de son heure de fin et de ses points (`missionStatus` dans `src/domain/mission.ts`) : en cours, accomplie, passée. Aucune tâche planifiée : une mission passe même si aucun téléphone n'est ouvert, et la base refuse de l'accomplir dès son heure de fin, même depuis un téléphone en retard.
- Chaque téléphone relit l'heure juste après la fin d'une mission (`useNow`), en plus de toutes les 10 secondes : les deux téléphones montrent la mission passée au même moment.
- La bulle se dégonfle doucement et dit « Le temps est passé ». Aucun point ne bouge, et l'interface ne parle jamais d'échec. La mission passée reste visible jusqu'à ce qu'un parent la ferme ou la relance, et ne compte plus dans le maximum. La bulle suit toujours la même règle sur chaque téléphone : la mission que le parent y a mise, sinon celle qui finit en premier, et une mission passée seulement si aucune n'est en cours. Une mission passée alors qu'une autre est en cours rejoint donc les autres sous la créature (« temps passé »), où un toucher la remet dans la bulle.
- « Fermer » supprime la mission, comme « Retirer ». `relaunch_mission(id)` la relance : mêmes texte, points et durée, à partir de maintenant, au nom du parent qui relance. La fonction refuse une mission encore en cours (l'autre téléphone l'a relancée), accomplie ou fermée, et respecte le plafond de la base ; l'écran respecte le maximum du jeu. Une relance arrive sur l'autre téléphone par Realtime (`UPDATE` sur `missions`).

## Conséquences

- Le temps restant est relu toutes les 10 secondes et au retour au premier plan (`useNow`).
- Une mission vit tant que son enfant existe ou qu'un parent ne la ferme pas ; les missions accomplies restent en base, la lecture se limite aux 100 qui finissent le plus tard.

## Mise à jour : l'app native (US-61)

- **Mêmes règles** : `lib/domain/mission.dart` porte celles de `src/domain/mission.ts` (état dérivé, temps restant, missions visibles, plafond), les mêmes fonctions de base (`complete_mission`, `relaunch_mission`) donnent les points et relancent ; aucune migration.
- **Lecture** : un `MissionsStore` par famille, ouvert par l'accueil, lit les 100 missions et suit l'autre téléphone (missions et `point_events`), relu 300 ms après le dernier changement ; une lecture partie avant un changement fait ici est ignorée.
- **Temps** : relu toutes les 10 secondes, juste après la prochaine fin et au retour au premier plan (`AppLifecycleListener`), à l'heure de `clockProvider`.
- **Écran** : la bulle au-dessus de la créature (anneau du temps, dégonflée une fois le temps passé, confettis à l'accomplissement, simple fondu animations réduites) ; « ✓ Fait », « Retirer la mission », « Relancer » et « Fermer » dans la première carte de « Maintenant », les autres missions en lignes. Le total affiché attend la fin des confettis.
