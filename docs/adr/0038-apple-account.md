# 0038 · Le compte Apple : connexion sur iPhone, et révocation à la suppression

- Statut : acceptée
- Date : 2026-12-23

## Contexte

L'ADR 0035 prévoit « Se connecter avec Apple » sur iPhone. Apple demande aussi que supprimer son compte retire l'app du compte Apple (« révoquer le jeton »). Cette demande se signe avec une clé privée Apple, qui ne peut être ni dans l'app ni dans le dépôt.

## Décision

- **La connexion passe par la feuille native d'iOS** (nouvelle dépendance `sign_in_with_apple`, qui dessine aussi le bouton comme Apple l'exige). Le bouton n'existe que sur iPhone, en premier. L'app ne demande que l'adresse e-mail, jamais le nom.
- **Un mot à usage unique (nonce)** accompagne chaque demande : Apple n'en voit que l'empreinte (`crypto`, déjà utilisé par Supabase), et Supabase vérifie le mot. Un jeton volé ne sert à rien sans lui.
- **Lier Apple à un compte existant** se fait dans les réglages, comme pour Google.
- **Rien d'Apple n'est gardé en base.** Pour révoquer, il faut un jeton récent. Plutôt que d'en stocker un par parent, l'app rouvre la feuille d'Apple au moment de la suppression : elle donne un code valable une fois, cinq minutes.
- **Une Edge Function Supabase, `revoke-apple`**, est le seul code serveur du projet (gratuite). Elle vérifie la session du parent auprès de Supabase Auth, échange le code contre un jeton, vérifie que ce compte Apple est bien celui lié au parent, puis le révoque. La clé Apple est un secret de Supabase. Elle n'écrit ni code ni jeton dans ses journaux.
  - `verify_jwt` est coupé : la fonction fait elle-même cette vérification, valable quel que soit le type de clé du projet.
  - Sa logique (`revoke.ts`) n'utilise que les standards du web : Vitest la teste sous Node.
- **La révocation vient avant la suppression**, qui reste la fonction SQL de l'ADR 0019.
  - Feuille fermée ou réseau absent : rien n'est supprimé, le parent réessaie.
  - Apple refuse, ou la suppression se fait depuis Android : le compte est supprimé quand même. Un parent peut toujours effacer ses données. L'écran de connexion lui explique alors comment retirer Éclo de son compte Apple.

## Conséquences

- Il faut le compte développeur Apple : l'identifiant de l'app avec « Sign in with Apple », une clé `.p8`, le fournisseur Apple activé dans Supabase, et la fonction déployée avec ses secrets (`mobile/README.md`).
- Un parent déjà inscrit par e-mail doit d'abord lier Apple dans les réglages. S'il choisit « Masquer mon adresse e-mail » sans l'avoir fait, Supabase y voit un nouveau compte.
- L'app web, gelée, supprime un compte sans révoquer Apple.
- Le retour de Google sur iPhone est prêt aussi : `Info.plist` lit l'adresse de retour dans `ios/Flutter/Google.xcconfig`, remplacée à la compilation.
