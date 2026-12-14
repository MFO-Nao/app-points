import Link from "next/link";
import type { ReactNode } from "react";

/** Frame of the screens opened from « Données » in the settings. */
export default function AccountPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <header className="flex items-center gap-2">
        <Link
          href="/reglages"
          aria-label="Retour aux réglages"
          className="-ml-3 flex min-h-11 min-w-11 items-center justify-center text-3xl font-extrabold"
        >
          ‹
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
      </header>
      {children}
    </main>
  );
}
