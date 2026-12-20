# 0035 · Se connecter avec Apple ou Google dans l'app native

- Statut : acceptée
- Date : 2026-12-20

## Contexte

L'app web connecte les parents par un code à 6 chiffres reçu par e-mail (ADR 0006). Dans une application native, on attend « Se connecter avec Apple » ou « avec Google ». Apple exige sa propre connexion dès qu'une app propose une connexion tierce comme Google (règle 4.8). Une famille réelle existe déjà, avec des comptes créés par e-mail.

## Décision

- **Trois façons de se connecter dans l'app native**, toutes par Supabase Auth :
  - « Se connecter avec Apple », sur iPhone (connexion native, jeton passé à `signInWithIdToken`) ;
  - « Se connecter avec Google », sur Android et sur iPhone (`google_sign_in`, puis `signInWithIdToken`) ;
  - le code à 6 chiffres par e-mail, en secours, comme sur l'app web, qui ne change pas.
- **Lier un compte existant.** Un parent déjà connecté (par e-mail) lie Apple ou Google à son compte dans les réglages (`linkIdentity`). Ensuite, il se connecte avec Apple ou Google et retrouve sa famille, ses enfants et ses points. Sans cette liaison, « Masquer mon adresse e-mail » d'Apple donnerait une adresse relais, et Supabase créerait un nouveau compte, vide.
- **La liaison passe par le jeton de Google** (`linkIdentityWithIdToken`), comme la connexion. Elle demande « Allow manual linking » dans Supabase. Un compte Google qui ouvre déjà un autre compte Éclo ne se lie pas : l'app le dit. Un compte Google dont l'adresse vérifiée est celle d'un compte e-mail existant l'ouvre directement : Supabase lie seul deux identités à la même adresse.
- **Le code famille ne change pas** : il sert à rejoindre la famille de l'autre parent, quelle que soit la façon de se connecter.
- **Supabase vérifie le jeton de Google** : il doit être émis pour l'un des identifiants clients déclarés dans Supabase. Pas de nonce : `google_sign_in` 7 ne le renouvelle pas à chaque connexion, et Supabase l'accepte absent.
- **Le bouton Google n'apparaît que si l'app connaît ses identifiants clients** (passés à la compilation, comme l'URL de Supabase) : sur iPhone, il attend la US-66.
- **Aucun secret dans l'app** : seule la clé `anon`. Les identifiants des fournisseurs (Services ID et clé Apple, client OAuth Google) se règlent dans le tableau de bord de Supabase et dans les consoles d'Apple et de Google, jamais dans le dépôt.

## Conséquences

- « Se connecter avec Apple » demande le compte développeur Apple payant : cette partie attend qu'il soit pris. Google et le code par e-mail suffisent pour développer sur Android.
- Supprimer son compte (ADR 0019) doit aussi révoquer le jeton Apple, comme l'exige Apple. Cela demande la clé Apple, donc un serveur : une Edge Function Supabase (gratuite), le seul code serveur du projet. Elle aura sa propre ADR.
- Un compte créé directement avec Apple ou Google, sans liaison, est un nouveau parent : il crée ou rejoint une famille comme aujourd'hui.
- Les politiques de confidentialité des stores mentionnent ces fournisseurs.
- L'ADR 0006 reste valable pour l'app web et pour le code de secours.
