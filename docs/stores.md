# Publier Éclo : fiches et marche à suivre

Décisions : [ADR 0039](adr/0039-publishing.md). Exigences des stores relues le 2026-12-23.

## Textes

| Champ                           | Texte                                                                    |
| ------------------------------- | ------------------------------------------------------------------------ |
| Nom                             | Éclo                                                                     |
| Sous-titre (Apple, 30)          | Des points, une créature                                                 |
| Description courte (Google, 80) | Tes encouragements font grandir la créature de ton enfant.               |
| Mots-clés (Apple, 100)          | parents,famille,routine,mission,encouragement,points,motivation,créature |
| Catégorie                       | Google Play : Être parent. App Store : Style de vie                      |
| Politique de confidentialité    | https://app-points.vercel.app/confidentialite                            |
| Suppression du compte (Google)  | https://app-points.vercel.app/suppression-compte                         |

Description longue :

> Éclo aide les parents à encourager les bons comportements.
>
> Ton enfant a mis la table, rangé sa chambre, été gentil avec sa sœur ? Donne-lui des points, avec un mot pour dire pourquoi. Chaque point fait grandir sa créature : d'abord un œuf, puis un bébé, jusqu'à l'adulte, avec des accessoires à gagner.
>
> • Les points ne baissent jamais : pas de punition, pas de classement entre frères et sœurs.
> • Des missions et des routines pour les moments de la journée.
> • Une créature à nourrir, à soigner et à coucher.
> • Les deux parents partagent la même famille, chacun sur son téléphone.
>
> Les enfants n'ont pas de compte : ils regardent l'écran de leur parent et touchent leur créature.
>
> Gratuit, sans publicité, sans achat et sans pistage.

## Public et classification

- Google Play, « Public cible et contenu » : **18 ans et plus**. À « l'app peut-elle attirer les enfants ? », répondre honnêtement oui : la créature est mignonne. La fiche porte alors la mention « Non conçue pour les enfants ».
- App Store : ne **pas** choisir « Made for Kids ».
- Classification par âge : ni violence, ni achat, ni échange entre inconnus. Le texte écrit par un parent n'est vu que par l'autre parent de sa famille.
- Publicité : non. Achats intégrés : non.

## Données déclarées

Rien n'est « partagé » au sens de Google : Supabase traite les données pour l'app. Rien ne sert à « suivre » l'utilisateur au sens d'Apple.

| Donnée                              | Google Play (sécurité des données)     | Apple (confidentialité) | Pourquoi                           |
| ----------------------------------- | -------------------------------------- | ----------------------- | ---------------------------------- |
| Adresse e-mail du parent            | Adresse e-mail                         | Email Address           | Fonctions de l'app, gestion compte |
| Identifiant du compte               | ID utilisateur                         | User ID                 | Fonctions de l'app, gestion compte |
| Prénom des enfants, nom du parent   | Nom                                    | Name                    | Fonctions de l'app                 |
| Motifs, missions et routines écrits | Autre contenu généré par l'utilisateur | Other User Content      | Fonctions de l'app                 |
| Points, créature, repas, sommeil    | Autres actions                         | Gameplay Content        | Fonctions de l'app                 |

- Le nom et la photo du parent viennent de Google, s'il se connecte avec : l'app ne les affiche pas, mais Supabase les garde. La photo se déclare aussi : « Photos » chez Google Play, « Photos or Videos » chez Apple.
- Adresse IP et type d'appareil de chaque connexion : Supabase les garde pour la sécurité des comptes.
  - Apple : les déclarer dans « Other Data Types », liés à l'utilisateur, sans suivi, pour les fonctions de l'app.
  - Google : rien à déclarer. « Device or other IDs » vise un identifiant d'appareil ou d'app, et Éclo n'en lit aucun.
  - Aucune position, chez l'un comme chez l'autre : l'app n'en déduit pas de l'adresse IP.
- Pour chaque ligne : collectée, **liée à l'utilisateur**, non utilisée pour le suivi.
- Google, « obligatoire ou facultative » : l'adresse, l'identifiant et le prénom sont obligatoires ; le reste est facultatif.
- Google : données chiffrées en transit, oui ; suppression possible, oui, avec l'adresse ci-dessus.

## Accès pour les équipes de revue

Le code par e-mail n'arrive pas chez elles. Écrire dans « App access » (Google) et « App Review Information » (Apple) :

> Sign in with your own Google or Apple account: every feature is then available, free of charge. Tap « Créer notre famille », add a child (any first name), then « Donner des points » to see the egg hatch and grow. To delete the account: Réglages, « Supprimer mon compte », type SUPPRIMER.

Google peut demander un compte prêt à l'emploi : créer alors un compte Google réservé à la revue, jamais un compte personnel.

## Marche à suivre

### 1. Une fois pour toutes

1. Ouvrir le compte Google Play (25 $, une fois) et le compte développeur Apple (99 $ par an). Choisir une adresse de contact dédiée : elle sera publique.
2. Régler Google et Apple dans les consoles et dans Supabase, et déployer `revoke-apple` : voir [`mobile/README.md`](../mobile/README.md).
3. Créer la clé d'envoi Android, **hors du dépôt**, et la sauvegarder. Le même mot de passe sert à la clé et au fichier :

   ```powershell
   & "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore "$env:USERPROFILE\eclo-upload.jks" -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```

4. App Store Connect, Utilisateurs et accès, Intégrations : créer une clé d'API d'équipe avec le rôle **Admin** (nécessaire pour les certificats gérés par Apple). Créer la fiche de l'app `io.github.mfonao.eclo`.
5. GitHub, Settings, Environments : créer `stores`, limité à la branche `main`, avec :

   | Variables                                                                   | Secrets                                                            |
   | --------------------------------------------------------------------------- | ------------------------------------------------------------------ |
   | `SUPABASE_URL`, `SUPABASE_ANON_KEY` (déjà là, variables du dépôt)           | `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`             |
   | `GOOGLE_WEB_CLIENT_ID`, `GOOGLE_IOS_CLIENT_ID`, `GOOGLE_REVERSED_CLIENT_ID` | `APP_STORE_CONNECT_KEY` (le contenu du fichier `.p8` de l'étape 4) |
   | `APPLE_TEAM_ID`, `APP_STORE_CONNECT_KEY_ID`, `APP_STORE_CONNECT_ISSUER_ID`  |                                                                    |

   La clé Android se copie en base64 avec :

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\eclo-upload.jks")) | Set-Clipboard
   ```

### 2. Tester

Les testeurs et les équipes de revue créent leur compte. Avant de les inviter :

- [ ] Supabase : un serveur d'envoi d'e-mails (SMTP), ajouté à « Qui les traite » dans la politique, puis les inscriptions rouvertes.
- [ ] Google Cloud : écran de consentement OAuth publié (plus « en test »).

Ensuite :

1. GitHub, Actions, **Release**, « Run workflow ».
2. Android : déposer `eclo-google-play` dans Play Console, test fermé. Il faut **12 testeurs inscrits pendant 14 jours de suite**. Ajouter ensuite, au client OAuth Android de Google, l'empreinte SHA-1 de la clé de signature **de Google Play** (Play Console, Intégrité de l'app) : sans elle, la connexion Google échoue.
3. iPhone : l'app arrive dans TestFlight.

### 3. Avant d'ouvrir au public

- [ ] Captures d'écran avec des prénoms inventés, jamais ceux de vrais enfants.
- [ ] Une suppression de compte essayée de bout en bout, avec un compte de test, sur chaque téléphone.

### 4. Publier

1. Google Play : demander l'accès à la production, puis publier.
2. App Store : choisir la version de TestFlight, remplir la fiche, envoyer à la revue.
3. Installer Éclo depuis les deux stores.
