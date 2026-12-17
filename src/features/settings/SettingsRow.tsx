import Link from "next/link";
import type { ReactNode } from "react";

type SettingsRowProps = { href: string; title: string; children: ReactNode };

/** A line of the settings that opens a screen of its own. */
export default function SettingsRow({ href, title, children }: SettingsRowProps) {
  return (
    <Link
      href={href}
      className="bg-surface flex min-h-14 items-center justify-between gap-4 rounded-2xl px-4 py-2 active:scale-[0.98]"
    >
      <span className="flex flex-col">
        <span className="font-bold">{title}</span>
        <span className="text-foreground/70 text-sm">{children}</span>
      </span>
      <span aria-hidden="true" className="text-2xl font-extrabold">
        ›
      </span>
    </Link>
  );
}
