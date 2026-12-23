import type { Metadata } from "next";
import Link from "next/link";
import PublicPage from "@/components/ui/PublicPage";
import { APP_NAME } from "@/config/theme";

export const metadata: Metadata = { title: `Confidentialité · ${APP_NAME}` };

/** The privacy policy the stores link to. Changing what the app keeps changes this page too. */
export default function PrivacyPage() {
  return (
    <PublicPage title="Politique de confidentialité">
      <p>En vigueur depuis le 23 décembre 2026, pour l&apos;app iPhone, Android et web.</p>

      <section aria-labelledby="short">
        <h2 id="short">En bref</h2>
        <ul>
          <li>{APP_NAME} s&apos;adresse aux parents. Les enfants n&apos;ont pas de compte.</li>
          <li>Pas de publicité, pas de mesure d&apos;audience, pas de pistage.</li>
          <li>
            Tes données ne sont ni vendues ni données : elles servent à faire marcher l&apos;app.
          </li>
          <li>Tu peux tout effacer toi-même, tout de suite et pour de bon.</li>
        </ul>
      </section>

      <section aria-labelledby="who">
        <h2 id="who">Qui est responsable</h2>
        <p>
          {APP_NAME} est édité par un particulier. Son nom et son adresse de contact sont sur la
          fiche d&apos;{APP_NAME} dans l&apos;App Store et sur Google Play.
        </p>
      </section>

      <section aria-labelledby="what">
        <h2 id="what">Ce qui est gardé</h2>
        <ul>
          <li>
            <strong>Sur toi</strong> : ton adresse e-mail, l&apos;identifiant de ton compte, tes
            connexions (date, adresse IP, type d&apos;appareil ou de navigateur), tes essais ratés
            de code famille et, si tu les utilises, le lien avec ton compte Apple ou Google (ton nom
            et ta photo, si Google les transmet). Avec «&nbsp;Masquer mon adresse e-mail&nbsp;»
            d&apos;Apple, seule une adresse relais est connue.
          </li>
          <li>
            <strong>Sur ta famille</strong> : un code pour inviter l&apos;autre parent.
          </li>
          <li>
            <strong>Sur tes enfants</strong>, écrit par toi : leur prénom (un surnom suffit), la
            couleur, l&apos;espèce et les accessoires de leur créature, les points donnés avec leur
            motif, les missions, les routines, et les repas et le sommeil de la créature, avec le
            parent qui les a notés et l&apos;heure.
          </li>
          <li>
            <strong>Sur ton téléphone</strong> : ta session, le réglage des sons et les accessoires
            déjà vus. Sur iPhone, la sauvegarde de ton téléphone peut les contenir.
          </li>
        </ul>
        <p>
          N&apos;écris rien de sensible dans un motif, une mission ou une routine, comme une
          information de santé.
        </p>
      </section>

      <section aria-labelledby="why">
        <h2 id="why">Pourquoi, et jusqu&apos;à quand</h2>
        <p>
          Ces données servent à te connecter, à montrer la même chose aux deux parents et à faire
          grandir les créatures. C&apos;est nécessaire pour te rendre le service que tu demandes
          (article 6.1.b du RGPD). Elles sont gardées jusqu&apos;à ce que tu les effaces.
        </p>
      </section>

      <section aria-labelledby="where">
        <h2 id="where">Qui les traite</h2>
        <ul>
          <li>
            <strong>Supabase</strong> héberge les comptes et les données, en Irlande (Union
            européenne). L&apos;app lui parle directement : il voit passer ton adresse IP.
          </li>
          <li>
            <strong>Vercel</strong> héberge l&apos;app web et cette page. Comme tout hébergeur, il
            voit passer l&apos;adresse IP de tes visites.
          </li>
          <li>
            <strong>Apple</strong> ou <strong>Google</strong>, seulement si tu te connectes avec eux
            : ils savent que tu utilises {APP_NAME}, pas ce que tu y fais.
          </li>
        </ul>
        <p>
          Certaines de ces entreprises sont américaines : un accès depuis les États-Unis est encadré
          par leurs contrats de protection des données. L&apos;autre parent de ta famille voit les
          mêmes enfants et les mêmes points que toi. Personne d&apos;autre n&apos;y a accès dans
          l&apos;app.
        </p>
      </section>

      <section aria-labelledby="rights">
        <h2 id="rights">Tes droits</h2>
        <p>
          Dans les réglages de l&apos;app, «&nbsp;Remettre à zéro&nbsp;» efface tous les enfants et
          leurs points, et «&nbsp;Supprimer mon compte&nbsp;» efface ton compte. Tout est expliqué
          dans <Link href="/suppression-compte">Supprimer mon compte</Link>.
        </p>
        <p>
          Tu peux aussi demander une copie de tes données, une correction ou un effacement, pour toi
          ou pour tes enfants, à l&apos;adresse de contact de la fiche d&apos;{APP_NAME}. Si la
          réponse ne te convient pas, tu peux saisir la{" "}
          <a href="https://www.cnil.fr/fr/plaintes">CNIL</a>.
        </p>
      </section>

      <section aria-labelledby="changes">
        <h2 id="changes">Si cette page change</h2>
        <p>La date en haut de la page change avec elle.</p>
      </section>
    </PublicPage>
  );
}
