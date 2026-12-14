"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { accountRepository } from "@/data/accountRepository";
import { authRepository } from "@/data/authRepository";
import AccountPage from "./AccountPage";
import ConfirmForm from "./ConfirmForm";
import FamilyCheck from "./FamilyCheck";

/** « Supprimer mon compte »: erases the parent, and the family with them if they are alone in it. */
export default function DeleteAccountScreen() {
  const router = useRouter();

  function leave() {
    // Back to the home address first: signing in again must not land on this screen.
    router.replace("/");
    void authRepository.leaveDeletedAccount();
  }

  return (
    <AccountPage title="Supprimer mon compte">
      <FamilyCheck>
        {(family) => (
          <>
            <div className="flex flex-col gap-3 text-lg">
              {family.parentCount > 1 ? (
                <>
                  <p>Ton compte et ton adresse e-mail seront supprimés.</p>
                  <p>
                    Les enfants et leurs points restent à l&apos;autre parent, même les points que
                    tu as donnés. Pour tout effacer, commence par{" "}
                    <Link
                      href="/reglages/remise-a-zero"
                      className="font-bold underline underline-offset-4"
                    >
                      remettre à zéro
                    </Link>
                    .
                  </p>
                </>
              ) : (
                <p>
                  Ton compte et ton adresse e-mail seront supprimés, avec ta famille, tous les
                  enfants et leurs points.
                </p>
              )}
              <p className="font-bold">
                C&apos;est immédiat et définitif : on ne peut pas revenir en arrière.
              </p>
            </div>
            <ConfirmForm
              word="SUPPRIMER"
              action="Supprimer mon compte"
              busyLabel="Suppression…"
              erase={accountRepository.deleteAccount}
              onDone={leave}
            />
          </>
        )}
      </FamilyCheck>
    </AccountPage>
  );
}
