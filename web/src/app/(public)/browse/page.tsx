"use client";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { Explorer } from "@/components/explorer";
import { Logo } from "@/components/icons";
import { LegalLinks } from "@/components/legal";
import { MobileBrowse } from "@/components/mobile";
import { ThemeToggle } from "@/components/theme-toggle";
import { Container, LinkButton } from "@/components/ui";
import { NO_FILTERS, filtersFromQuery, type PublicFilters } from "@/lib/public-filters";
import { usePublicLots } from "@/lib/queries";

/** Every open public auction, readable without an account. Filters follow the chosen property type. */
export default function Browse() {
  const { data: lots, isError, refetch } = usePublicLots();
  // Coming from the landing page's "See auctions" button, the filters chosen there are the starting point; the visitor's own changes replace them.
  const q = useSyncExternalStore(() => () => {}, () => location.search, () => "");
  const fromLink = useMemo(() => (q ? filtersFromQuery(q) : NO_FILTERS), [q]);
  const [edited, setEdited] = useState<PublicFilters | null>(null);
  const f = edited ?? fromLink;
  const setF = (u: PublicFilters | ((o: PublicFilters) => PublicFilters)) => setEdited((prev) => (typeof u === "function" ? u(prev ?? fromLink) : u));
  const login = "/login?next=%2F";

  return (
    <>
    <MobileBrowse lots={lots} isError={isError} refetch={refetch} f={f} setF={setF} />
    <div className="hidden min-h-dvh bg-paper text-ink lg:block">{/* desktop; phones and tablets get MobileBrowse above */}
      <header className="sticky top-0 z-20 border-b border-line bg-paper/95 backdrop-blur">
        <Container className="flex items-center gap-4 py-3">
          <Link href="/" translate="no" className="mr-auto flex items-center gap-2.5 font-display text-lg font-semibold no-underline"><Logo />Assets eAuction</Link>
          <Link href="/" className="hidden text-sm text-muted sm:inline">← Back to site</Link>
          <ThemeToggle />
          <LinkButton href={login}>Log in to bid</LinkButton>
        </Container>
      </header>

      <Container className="grid gap-5 py-8 pb-16">
        <div>
          <h1 className="sr-only">All public properties</h1>
          <p className="max-w-[62ch] text-muted">Browse every property we list, filter by what you want to buy and open any of them. Log in when you are ready to bid.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-m border border-line bg-leaf-soft px-4 py-2.5 text-sm">
          <span><b>Bidding needs a login.</b> Invited private auctions show after you log in.</span>
          <Link href={login} className="ml-auto font-semibold">Log in →</Link>
        </div>

        <Explorer withSoon lots={lots} isError={isError} refetch={refetch} f={f} setF={setF} />
      </Container>
      <footer className="border-t border-line py-6 text-sm text-muted"><Container className="grid justify-items-center gap-2 text-center"><LegalLinks copyright /></Container></footer>
    </div>
    </>
  );
}
