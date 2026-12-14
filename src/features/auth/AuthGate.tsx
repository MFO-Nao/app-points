"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { authRepository, type AuthState } from "@/data/authRepository";
import LoginScreen from "./LoginScreen";

/** The server does not know who is signed in: the session lives in the app's storage. */
const LOADING_ON_SERVER: AuthState = { status: "loading" };
const loadingOnServer = () => LOADING_ON_SERVER;

/** Shows its children to a signed-in parent, the sign-in screen otherwise. */
export default function AuthGate({ children }: { children: ReactNode }) {
  const auth = useSyncExternalStore(
    authRepository.subscribe,
    authRepository.getState,
    loadingOnServer,
  );

  if (auth.status === "loading") return <main className="flex-1" aria-busy="true" />;
  if (auth.status === "signed-out") return <LoginScreen accountDeleted={auth.accountDeleted} />;
  if (auth.status === "unavailable") {
    return (
      <main className="flex flex-1 items-center justify-center px-6 text-center">
        <p role="alert" className="text-danger text-lg font-bold">
          La connexion est indisponible pour le moment. Réessaie plus tard.
        </p>
      </main>
    );
  }
  return children;
}
