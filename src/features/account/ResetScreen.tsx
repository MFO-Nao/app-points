"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { PRIMARY } from "@/components/ui/formStyles";
import { accountRepository } from "@/data/accountRepository";
import { useChildren } from "@/features/children/ChildrenContext";
import { usePoints } from "@/features/points/PointsContext";
import AccountPage from "./AccountPage";
import ConfirmForm from "./ConfirmForm";
import FamilyCheck from "./FamilyCheck";

const TITLE = "Remettre à zéro";
const names = new Intl.ListFormat("fr", { type: "conjunction" });

/** « Remettre à zéro »: erases every child of the family, to start the game over. */
export default function ResetScreen() {
  const { state, refresh, reload } = useChildren();
  const { reload: reloadPoints } = usePoints();
  // Whether the children shown are those of the family right now.
  const [checked, setChecked] = useState<"loading" | "yes" | "failed">("loading");
  const [done, setDone] = useState(false);
  const doneMessage = useRef<HTMLParagraphElement>(null);

  // The other parent may have added a child since the list was read.
  const check = useCallback(
    () => void refresh().then((upToDate) => setChecked(upToDate ? "yes" : "failed")),
    [refresh],
  );
  useEffect(() => {
    check();
    // Next.js keeps the screens it leaves, hidden, with their state: start afresh next time.
    return () => {
      setChecked("loading");
      setDone(false);
    };
  }, [check]);
  useEffect(() => {
    if (done) doneMessage.current?.focus();
  }, [done]);

  if (done) {
    return (
      <AccountPage title={TITLE}>
        <p ref={doneMessage} tabIndex={-1} className="text-lg font-bold outline-none">
          C&apos;est fait : tout est remis à zéro.
        </p>
        <Link href="/" className={`${PRIMARY} flex items-center justify-center`}>
          Retour à l&apos;accueil
        </Link>
      </AccountPage>
    );
  }
  if (checked === "failed") {
    return (
      <AccountPage title={TITLE}>
        <p role="alert" className="text-danger font-bold">
          Les enfants de ta famille n&apos;ont pas pu être lus.
        </p>
        <button
          type="button"
          onClick={() => {
            setChecked("loading");
            check();
          }}
          className={PRIMARY}
        >
          Réessayer
        </button>
      </AccountPage>
    );
  }
  if (checked === "loading" || state.status !== "ready") {
    return (
      <AccountPage title={TITLE}>
        <div className="flex-1" aria-busy="true" />
      </AccountPage>
    );
  }
  if (state.children.length === 0) {
    return (
      <AccountPage title={TITLE}>
        <p className="text-lg">Il n&apos;y a aucun enfant dans ta famille : rien à effacer.</p>
      </AccountPage>
    );
  }
  return (
    <AccountPage title={TITLE}>
      <FamilyCheck>
        {(family) => (
          <>
            <div className="flex flex-col gap-3 text-lg">
              <p>
                Tous les enfants de ta famille (
                {names.format(state.children.map((child) => child.firstName))}) seront effacés, avec
                leurs points et leurs accessoires.
              </p>
              {family.parentCount > 1 && (
                <p className="font-bold">L&apos;autre parent les perdra aussi.</p>
              )}
              <p>Ton compte et ta famille restent.</p>
              <p className="font-bold">C&apos;est définitif : on ne peut pas revenir en arrière.</p>
            </div>
            <ConfirmForm
              word="EFFACER"
              action="Tout effacer"
              busyLabel="Effacement…"
              erase={accountRepository.resetFamily}
              onDone={() => {
                setDone(true);
                reload();
                reloadPoints();
              }}
            />
          </>
        )}
      </FamilyCheck>
    </AccountPage>
  );
}
