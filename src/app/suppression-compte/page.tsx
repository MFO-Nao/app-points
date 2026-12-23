import type { Metadata } from "next";
import Link from "next/link";
import PublicPage from "@/components/ui/PublicPage";
import { APP_NAME } from "@/config/theme";

export const metadata: Metadata = { title: `Supprimer mon compte · ${APP_NAME}` };

/** How to delete an account without the app: Google Play asks for this page (ADR 0039). */
export default function DeleteAccountHelpPage() {
  return (
    <PublicPage title={`Supprimer mon compte ${APP_NAME}`}>
      <section aria-labelledby="app">
        <h2 id="app">Dans l&apos;app</h2>
        <p>Réglages, «&nbsp;Supprimer mon compte&nbsp;», puis écris SUPPRIMER pour confirmer.</p>
      </section>

      <section aria-labelledby="web">
        <h2 id="web">Sans l&apos;app</h2>
        <ol className="flex flex-col gap-2">
          <li>
            <Link href="/">Connecte-toi sur le web</Link> avec l&apos;adresse e-mail de ton compte :
            tu reçois un code à 6 chiffres.
          </li>
          <li>
            Ouvre <Link href="/reglages/suppression-compte">Supprimer mon compte</Link>, puis écris
            SUPPRIMER.
          </li>
        </ol>
        <p>
          Tu ne peux pas te connecter ? Demande la suppression à l&apos;adresse de contact de la
          fiche d&apos;{APP_NAME} dans l&apos;App Store ou sur Google Play, depuis l&apos;adresse
          e-mail de ton compte.
        </p>
      </section>

      <section aria-labelledby="erased">
        <h2 id="erased">Ce qui est effacé</h2>
        <ul>
          <li>Ton compte, ton adresse e-mail et tes connexions, tout de suite et pour de bon.</li>
          <li>
            Si tu es le seul parent de la famille : la famille et tous les enfants, avec leurs
            points, missions, routines, repas et sommeil.
          </li>
          <li>
            S&apos;il y a un autre parent, il garde les enfants, leurs points avec les motifs que tu
            as écrits, leurs missions et leurs routines. Pour tout effacer, choisis d&apos;abord
            «&nbsp;Remettre à zéro&nbsp;» dans les réglages.
          </li>
        </ul>
      </section>

      <section aria-labelledby="apple">
        <h2 id="apple">Si tu te connectes avec Apple ou Google</h2>
        <p>
          L&apos;app iPhone retire aussi {APP_NAME} de ton compte Apple. Depuis le web ou Android,
          fais-le toi-même sur ton iPhone : Réglages, ton nom, «&nbsp;Se connecter avec
          Apple&nbsp;».
        </p>
        <p>
          Pour Google, retire {APP_NAME} dans ton{" "}
          <a href="https://myaccount.google.com/connections">compte Google</a>, à la page des apps
          connectées.
        </p>
      </section>

      <p>
        <Link href="/confidentialite">Politique de confidentialité</Link>
      </p>
    </PublicPage>
  );
}
