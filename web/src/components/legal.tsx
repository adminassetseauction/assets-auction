import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./icons";
import { ThemeToggle } from "./theme-toggle";
import { Container } from "./ui";

/** The links every page shows so the terms are one click away. */
/** The footer line: legal links and, with `copyright`, the copyright, all on one row (12 px on phones so it fits). */
export function LegalLinks({ className = "", copyright }: { className?: string; copyright?: boolean }) {
  return (
    <nav aria-label="Legal" className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 whitespace-nowrap text-[12px] lg:gap-x-5 lg:text-sm ${className}`}>
      <Link href="/terms" className="text-muted">Terms of Use</Link>
      <Link href="/privacy" className="text-muted">Privacy Notice</Link>
      {copyright && <span translate="no">© 2026 Assets eAuction</span>}
    </nav>
  );
}

/** Page frame for the legal text: logo, theme toggle, a title and the footer links. Works without a login. */
export function LegalShell({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div translate="no" className="min-h-dvh bg-paper text-ink">{/* the English text is the binding one */}
      <header className="sticky top-0 z-20 border-b border-line bg-paper/95 backdrop-blur">
        <Container className="flex items-center gap-4 py-3">
          <Link href="/" className="mr-auto flex items-center gap-2.5 font-display text-lg font-semibold no-underline"><Logo />Assets eAuction</Link>
          <Link href="/" className="hidden text-sm text-muted sm:inline">← Back to site</Link>
          <ThemeToggle />
        </Container>
      </header>
      <main>
        <Container className="grid max-w-[760px] gap-8 py-10 pb-16">
          <div>
            <h1 className="text-4xl">{title}</h1>
            <p className="mt-2 text-muted">{intro}</p>
            <p className="mt-3 inline-block rounded-full border border-line-strong px-3 py-1 text-xs font-semibold text-muted">Draft pending legal review · Last updated 28 October 2026</p>
          </div>
          {children}
        </Container>
      </main>
      <footer className="border-t border-line py-6 text-sm text-muted"><Container className="grid justify-items-center gap-2 text-center"><LegalLinks copyright /></Container></footer>
    </div>
  );
}

/** One numbered block of legal text. */
export function Clause({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return <section id={id} className="grid scroll-mt-24 gap-2"><h2 className="font-sans text-lg font-semibold">{title}</h2><div className="grid gap-2 leading-relaxed text-ink-2">{children}</div></section>;
}

export const List = ({ items }: { items: ReactNode[] }) => <ul className="grid list-disc gap-1.5 pl-5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
