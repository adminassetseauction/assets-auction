"use client";
import Link from "next/link";
import { Instrument_Serif, Plus_Jakarta_Sans } from "next/font/google";
import { Suspense, useEffect, useMemo, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { Explorer } from "@/components/explorer";
import { PillSelect } from "@/components/filter-bar";
import { Icon, Logo } from "@/components/icons";
import { TypeName } from "@/components/lang-toggle";
import { LegalLinks } from "@/components/legal";
import { CARD, LotTabs, Rail, findTabs, watchTabs } from "@/components/lot-tabs";
import { PublicLotCard, SoonCard } from "@/components/lots";
import { MobileHome } from "@/components/mobile";
import { BuyRequest, SellFlow } from "@/components/sell-flow";
import { ThemeToggle } from "@/components/theme-toggle";
import { Container, EmptyState, LinkButton, buttonClass, cn } from "@/components/ui";
import { useNow } from "@/lib/clock";
import { inr } from "@/lib/format";
import { BUDGET_BARS, CLOSING, NO_FILTERS, TYPES, type PublicFilters, activeCount, matchesFilters, price, sortLots } from "@/lib/public-filters";
import { usePublicLots, useSoonLots } from "@/lib/queries";

const serif = Instrument_Serif({ weight: "400", style: ["normal", "italic"], subsets: ["latin"], variable: "--font-serif2" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });
// Own fonts for this page; colours come from the portal theme, so light and dark follow it.
const LOOK = {
  "--display": "var(--font-serif2), Georgia, serif", "--font-display": "var(--font-serif2), Georgia, serif",
  "--font-sans": "var(--font-jakarta), system-ui, sans-serif", fontFamily: "var(--font-jakarta), system-ui, sans-serif",
} as CSSProperties;
const RULES = [["Verified", "bidders only, checked before they bid"], ["About 10%", "earnest money, returned if you do not win"], ["48 hours", "for the winner to pay the 25% deposit"], ["15 days", "to pay the balance and complete"]];
/** The picture behind the hero: a stock photo from public/demo. Replace the file path with your own photo (wide, with open sky or lawn along the bottom where the panel sits). */
function HeroScene() {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/demo/p27.jpg" alt="" fetchPriority="high" className="absolute inset-0 -z-10 size-full object-cover object-[50%_30%]" />;
}

/** A filter button that opens a short list above it (the hero sits at the bottom of its box). Only one is open at a time. */
function HeroPop({ label, n, children }: { label: string; n: number; children: ReactNode }) {
  return (
    <details name="hero-pop" className="relative">
      <summary className={cn("flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full border bg-paper px-5 text-sm font-semibold transition hover:border-ink [&::-webkit-details-marker]:hidden", n ? "border-live" : "border-line-strong")}>
        {label}{n > 0 && <span className="grid size-5 place-items-center rounded-full bg-live text-xs text-on-cta">{n}</span>}<Icon name="chevron" className="size-4 text-muted" />
      </summary>
      <div className="absolute bottom-[calc(100%+6px)] left-0 z-30 grid max-h-64 w-60 gap-0.5 overflow-y-auto rounded-m border border-line bg-sheet p-3 shadow-pop">{children}</div>
    </details>
  );
}
const Opt = ({ type, on, onChange, children }: { type: "checkbox" | "radio"; on: boolean; onChange: () => void; children: ReactNode }) => (
  <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm"><input type={type} name={type === "radio" ? "hero-opt" : undefined} checked={on} onChange={onChange} className="size-4 accent-[var(--live)]" />{children}</label>
);

export default function Welcome() {
  const { data: lots, isError, refetch } = usePublicLots();
  const { data: soon } = useSoonLots();
  const now = useNow();
  const [f, setF] = useState<PublicFilters>(NO_FILTERS);
  const patch = (p: Partial<PublicFilters>) => setF((o) => ({ ...o, ...p }));
  const [picked, setGoal] = useState<"buy" | "sell" | null>(null);
  // the Sell tab and the login page link here with ?goal=sell; the Buy/Sell switch decides after that
  const urlSell = useSyncExternalStore(() => () => {}, () => new URLSearchParams(location.search).get("goal") === "sell", () => false);
  const buying = (picked ?? (urlSell ? "sell" : "buy")) === "buy";
  // an open hero list closes when the visitor clicks anywhere else
  useEffect(() => {
    const close = (e: MouseEvent) => document.querySelectorAll("details[name=hero-pop][open]").forEach((d) => { if (!d.contains(e.target as Node)) d.removeAttribute("open"); });
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  const cities = useMemo(() => [...new Set((lots ?? []).map((l) => l.city))].sort(), [lots]);
  const match = (lots ?? []).filter((l) => matchesFilters(l, f, now));
  const live = sortLots((lots ?? []).filter((l) => l.start <= now), "hot").slice(0, 8);
  const go = () => document.getElementById("explore")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  /** Start the list below from these filters and scroll to it. */
  const open = (p: Partial<PublicFilters>) => { setF({ ...NO_FILTERS, ...p }); go(); };
  const cityTiles = useMemo(() => {
    const m = new Map<string, { n: number; min: number }>();
    for (const l of lots ?? []) { const c = m.get(l.city) ?? { n: 0, min: Infinity }; m.set(l.city, { n: c.n + 1, min: Math.min(c.min, price(l)) }); }
    return [...m].sort((x, y) => y[1].n - x[1].n || x[0].localeCompare(y[0]));
  }, [lots]);
  // a section with nothing in it is left out; while loading or after a failed load it stays, to show that state
  const showLive = isError || !lots || !now || live.length > 0, showAll = isError || !lots || lots.length > 0;
  const nav = "rounded-full px-3 py-2.5 [font-weight:var(--nav-weight,500)] text-ink-2 no-underline hover:bg-sheet hover:text-ink";

  return (
    <div className={`${serif.variable} ${jakarta.variable} bg-paper text-ink`} style={LOOK}>
      <Suspense><MobileHome lots={lots} isError={isError} refetch={refetch} /></Suspense>
      <div className="hidden lg:block">{/* desktop; phones and tablets get MobileHome above */}
      <header className="fixed inset-x-0 top-0 z-20 border-b border-line/40 bg-paper/85 backdrop-blur-lg">
        <Container className="flex items-center gap-4 py-3">
          <Link href="/" translate="no" className="mr-auto flex items-center gap-2.5 font-[family-name:var(--font-newsreader)] text-lg font-semibold no-underline"><Logo />Assets eAuction</Link>
          <nav aria-label="Sections" className="hidden gap-1 whitespace-nowrap text-sm lg:flex">{showLive && <a href="#lots" className={nav}>Live now</a>}{showAll && <a href="#explore" className={nav}>All auctions</a>}{cityTiles.length > 0 && <a href="#cities" className={nav}>Cities</a>}</nav>
          <ThemeToggle />
          <span className="hidden lg:contents"><LinkButton href="/get-verified" variant="secondary">Get verified</LinkButton></span>
          <LinkButton href="/login">Log in</LinkButton>
        </Container>
      </header>

      <section id="top" aria-label="Find or sell a property" className="border-b border-line">
        <div className="relative isolate overflow-hidden">
          <HeroScene />
          <Container className="flex min-h-[520px] items-end py-6 lg:min-h-[600px] lg:py-10">
            <div className="mx-auto grid w-full max-w-[860px] gap-4 rounded-[20px] border border-line bg-sheet/85 p-5 shadow-[0_20px_60px_var(--shadow)] backdrop-blur-md sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
                {buying
                  ? <h1 key="buy" translate="no" className={"min-w-0 text-3xl leading-tight tracking-tight sm:text-4xl"}>An auction portal to buy and sell verified, high-quality properties</h1>
                  : <h1 key="sell" className="min-w-0 text-3xl leading-[1.05] tracking-tight sm:text-4xl lg:text-5xl">Sell your <em className="text-live">property</em>, live.</h1>}
                <div role="tablist" aria-label="Your goal" className="inline-flex w-max max-w-full rounded-full border border-line-strong bg-paper p-1">
                  {([["buy", "I want to buy"], ["sell", "I want to sell"]] as const).map(([k, label]) => <button key={k} role="tab" type="button" aria-selected={(k === "buy") === buying} onClick={() => setGoal(k)} className={cn("min-h-11 rounded-full px-5 text-sm font-semibold transition", (k === "buy") === buying ? "bg-live text-on-live" : "text-ink-2")}>{label}</button>)}
                </div>
              </div>
              {buying ? (
                <div role="search" className="grid gap-3">
                  <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                    <PillSelect label="City" value={f.city} onChange={(v) => patch({ city: v })} options={[["", "All cities"], ...cities.map((c) => [c, c] as const)]} />
                    <button type="button" onClick={go} className={cn(buttonClass("primary", "md"), "w-full sm:w-max")}><span key={match.length}>See {match.length} {match.length === 1 ? "auction" : "auctions"}</span></button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <HeroPop label="Budget" n={f.bands.length}>
                      {BUDGET_BARS.map((b, i) => <Opt key={b} type="checkbox" on={f.bands.includes(i)} onChange={() => patch({ bands: f.bands.includes(i) ? f.bands.filter((x) => x !== i) : [...f.bands, i].sort((a, c) => a - c) })}>{b}</Opt>)}
                    </HeroPop>
                    <HeroPop label="Property type" n={f.type ? 1 : 0}>
                      {[["", "Any type"], ...TYPES.map((t) => [t, <TypeName key={t} t={t} />] as const)].map(([v, l]) => <Opt key={v} type="radio" on={f.type === v} onChange={() => patch({ type: v, bhk: "", facing: "", feats: [], legal: [], avail: [] })}>{l}</Opt>)}
                    </HeroPop>
                    <HeroPop label="Closing" n={f.closing ? 1 : 0}>
                      {CLOSING.map(([v, l]) => <Opt key={v} type="radio" on={f.closing === v} onChange={() => patch({ closing: v })}>{l}</Opt>)}
                    </HeroPop>
                    <button type="button" onClick={go} className="min-h-11 rounded-full border border-line-strong bg-paper px-5 text-sm font-semibold transition hover:border-ink">All filters{activeCount(f) > 0 ? ` · ${activeCount(f)}` : ""}</button>
                  </div>
                </div>
              ) : (
                <SellFlow />
              )}
            </div>
          </Container>
        </div>
      </section>

      {showLive && <section id="lots" className="-scroll-mt-4 py-14"><Container>
        <h2 className="text-3xl">Live now</h2>
        <p className="mb-5 mt-2 max-w-[56ch] text-muted">The hottest public auctions. Open any lot to read the details; log in to bid.</p>
        {isError ? <EmptyState title="Auctions did not load" action={<button type="button" className="underline" onClick={() => refetch()}>Try again</button>}>Check your connection and try again.</EmptyState>
          : <Rail label="Live auctions, scroll sideways">
              {!lots && [0, 1, 2].map((i) => <div key={i} aria-label="Loading auctions" className="h-72 w-[82%] shrink-0 animate-pulse rounded-m border border-line bg-sheet sm:w-[calc(50%-10px)] lg:w-[calc(33.333%-14px)]" />)}
              {live.map((l) => <PublicLotCard key={l.id} lot={l} now={now} className={CARD} />)}
              {lots && (
                <button type="button" onClick={() => open({})} className={cn(CARD, "group/all flex flex-col items-center justify-center gap-3 rounded-m border border-dashed border-line-strong bg-sheet p-6 text-center transition hover:border-live")}>
                  <span className="grid size-14 place-items-center rounded-full bg-live text-2xl text-on-cta transition group-hover/all:translate-x-1">→</span>
                  <b className="font-display text-2xl font-normal">Explore all auctions</b>
                  <span className="text-sm text-muted">Filter and sort every open auction</span>
                </button>
              )}
            </Rail>}
      </Container></section>}

      {!!soon?.length && (
        <section id="soon" className="-scroll-mt-4 border-t border-line py-14"><Container>
          <h2 className="text-3xl">Yet to be scheduled</h2>
          <p className="mb-5 mt-2 max-w-[56ch] text-muted">Properties coming to auction. The price and dates are announced when bidding is set up.</p>
          <Rail label="Properties yet to be scheduled, scroll sideways">{soon.map((l) => <SoonCard key={l.id} lot={l} className={CARD} />)}</Rail>
        </Container></section>
      )}

      {lots && lots.length > 0 && <>
        <section id="find" className="-scroll-mt-4 border-t border-line py-14"><Container>
          <h2 className="text-3xl">Find your auction</h2>
          <p className="mt-2 text-muted">Pick a way to cut the list, narrow it with the chips, then open the match in All auctions.</p>
          <LotTabs title="Find your auction" tabs={findTabs(lots)} now={now} onOpen={open} />
        </Container></section>
        <section className="border-t border-line py-14"><Container>
          <h2 className="text-3xl">Auctions worth watching</h2>
          <p className="mt-2 text-muted">What to act on first: closing soon, most contested, still open to a first bid, and opening soon.</p>
          <LotTabs title="Auctions worth watching" tabs={watchTabs(lots, now)} now={now} onOpen={open} />
        </Container></section>
      </>}

      {showAll && <section id="explore" className="-scroll-mt-4 border-t border-line py-14"><Container>
        <h2 className="text-3xl">All auctions</h2>
        <p className="mb-6 mt-2 text-muted">Filter the full list and sort it. Bidding needs a login.</p>
        <Explorer lots={lots} isError={isError} refetch={refetch} f={f} setF={setF} />
      </Container></section>}

      {cityTiles.length > 0 && (
        <section id="cities" className="-scroll-mt-4 border-t border-line py-14"><Container>
          <h2 className="text-3xl">Auctions by city</h2>
          <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3">
            {cityTiles.map(([city, c]) => (
              <button key={city} type="button" onClick={() => open({ city })} className="flex items-center justify-between gap-3 rounded-m border border-line bg-sheet p-4 text-left font-bold transition hover:border-ink">
                <span>{city}<small className="block text-sm font-medium tabular-nums text-muted">{c.n} {c.n === 1 ? "auction" : "auctions"} · From <span translate="no">{inr(c.min)}</span></small></span>
                <span className="text-muted" aria-hidden="true">›</span>
              </button>
            ))}
          </div>
        </Container></section>
      )}

      <section className="bg-leaf-soft py-14"><Container>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-7">
          {RULES.map(([big, small]) => <div key={big}><b className={`block font-display font-medium leading-none text-4xl`}>{big}</b><span className="mt-2 block opacity-75">{small}</span></div>)}
        </div>
      </Container></section>
      <section aria-labelledby="buyreq" className="py-14"><Container><div className="mx-auto grid max-w-3xl justify-items-center text-center">
        <h2 id="buyreq" className="text-3xl">Can&apos;t find the right property?</h2>
        <p className="mt-2 text-muted">Tell us what you want. We will call you when one comes up.</p>
        <div className="mt-5 text-left"><BuyRequest /></div>
      </div></Container></section>
      <footer className="border-t border-line py-6 text-sm text-muted"><Container className="grid justify-items-center gap-2 text-center"><LegalLinks copyright /></Container></footer>
      </div>
    </div>
  );
}
