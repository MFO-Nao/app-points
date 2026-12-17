"use client";

import { useState } from "react";
import { APP_NAME } from "@/config/theme";

/** The family code, large enough to read aloud, with a button to send it to the other parent. */
export default function FamilyCodeCard({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const text = `Rejoins notre famille sur ${APP_NAME} avec le code ${code}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: APP_NAME, text, url: window.location.origin });
      } else {
        await navigator.clipboard.writeText(code);
        setCopied(true);
      }
    } catch {
      // Share sheet dismissed, or clipboard refused: the code stays on screen.
    }
  }

  return (
    <div className="bg-surface flex flex-col items-center gap-3 rounded-3xl px-6 py-5">
      <p className="text-foreground/70 font-bold">Code de la famille</p>
      <p
        className="font-mono text-4xl font-extrabold tracking-[0.3em]"
        data-testid="family-code"
        aria-label={`Code de la famille : ${code.split("").join(" ")}`}
      >
        {code}
      </p>
      <button
        type="button"
        onClick={share}
        className="min-h-11 px-4 font-bold underline underline-offset-4"
      >
        {copied ? "Code copié" : "Partager le code"}
      </button>
    </div>
  );
}
