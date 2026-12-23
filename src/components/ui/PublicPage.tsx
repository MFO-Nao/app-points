import type { ReactNode } from "react";

type PublicPageProps = { title: string; children: ReactNode };

/** A page to read without signing in, linked from the stores (ADR 0039). */
export default function PublicPage({ title, children }: PublicPageProps) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-6 py-8 [&_a]:font-bold [&_a]:underline [&_h2]:text-xl [&_h2]:font-extrabold [&_li]:ml-5 [&_li]:list-disc [&_ol>li]:list-decimal [&_section]:flex [&_section]:flex-col [&_section]:gap-3 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-2">
      <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
      {children}
    </main>
  );
}
