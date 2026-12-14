"use client";

import { useState, type FormEvent } from "react";
import { INPUT, PRIMARY, SECONDARY } from "@/components/ui/formStyles";
import { APP_NAME } from "@/config/theme";
import { authRepository, type AuthFailure } from "@/data/authRepository";

const MESSAGES: Record<AuthFailure, string> = {
  "invalid-email": "Cette adresse e-mail ne semble pas valide.",
  "invalid-code": "Ce code est faux ou a expiré. Vérifie-le ou demande un nouveau code.",
  "rate-limited": "Trop de demandes d'affilée. Attends quelques minutes avant de réessayer.",
  network: "Pas de connexion. Vérifie le réseau et réessaie.",
  unknown: "Un problème est survenu. Réessaie dans un instant.",
};

/**
 * Two steps: the parent types their e-mail, then the 6-digit code received by e-mail.
 * `accountDeleted`: the parent has just deleted their account, and is told so.
 */
export default function LoginScreen({ accountDeleted }: { accountDeleted?: boolean }) {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function requestCode() {
    setBusy(true);
    setError(null);
    const result = await authRepository.sendCode(email);
    setBusy(false);
    if (!result.ok) return setError(MESSAGES[result.reason]);
    setStep("code");
    setCode("");
    setNotice(`Un code à 6 chiffres a été envoyé à ${email.trim()}.`);
  }

  async function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await requestCode();
  }

  async function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await authRepository.verifyCode(email, code);
    setBusy(false);
    // On success the session changes and AuthGate shows the app.
    if (!result.ok) setError(MESSAGES[result.reason]);
  }

  function changeEmail() {
    setStep("email");
    setError(null);
    setNotice(null);
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-6 py-10">
      <header className="flex flex-col gap-2 text-center">
        <h1 className="text-4xl font-extrabold tracking-tight">{APP_NAME}</h1>
        <p className="text-foreground/70 text-lg">Connexion</p>
      </header>

      {accountDeleted && step === "email" && (
        <p role="status" className="text-center text-lg font-bold">
          Ton compte est supprimé.
        </p>
      )}

      {step === "email" ? (
        <form onSubmit={submitEmail} className="flex flex-col gap-4" noValidate>
          <label className="flex flex-col gap-2">
            <span className="font-bold">Ton adresse e-mail</span>
            <input
              type="email"
              name="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={INPUT}
            />
          </label>
          <button type="submit" disabled={busy} className={PRIMARY}>
            {busy ? "Envoi…" : "Recevoir un code"}
          </button>
        </form>
      ) : (
        <form onSubmit={submitCode} className="flex flex-col gap-4" noValidate>
          {notice && (
            <p role="status" className="text-foreground/70 text-center">
              {notice}
            </p>
          )}
          <label className="flex flex-col gap-2">
            <span className="font-bold">Code reçu par e-mail</span>
            <input
              type="text"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9 ]*"
              maxLength={7}
              required
              value={code}
              onChange={(event) => setCode(event.target.value)}
              className={`${INPUT} text-center text-2xl tracking-[0.4em]`}
            />
          </label>
          <button type="submit" disabled={busy} className={PRIMARY}>
            {busy ? "Vérification…" : "Se connecter"}
          </button>
          <div className="flex justify-between">
            <button type="button" onClick={changeEmail} className={SECONDARY}>
              Changer d&apos;e-mail
            </button>
            <button type="button" onClick={requestCode} disabled={busy} className={SECONDARY}>
              Renvoyer le code
            </button>
          </div>
        </form>
      )}

      {error && (
        <p role="alert" className="text-danger text-center font-bold">
          {error}
        </p>
      )}
    </main>
  );
}
