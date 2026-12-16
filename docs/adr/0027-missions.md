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

## Conséquences

- Le temps restant est relu toutes les 10 secondes et au retour au premier plan (`useNow`).
- Une mission vit tant que son enfant existe ; les missions terminées restent en base, la lecture se limite aux 100 dernières.
