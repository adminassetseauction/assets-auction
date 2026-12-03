"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { useNow } from "@/lib/clock";
import { inrShort, left } from "@/lib/format";
import { useSoonLots } from "@/lib/queries";
import { AREAS, BHKS, BUDGET, BUDGET_BARS, BY_TYPE, CLOSING, EMDS, NO_FILTERS, AUCTION_TABS, SORTS, STATUS, soonMatches, factValues, TYPES, areaOf, filtersToQuery, matchesFilters, price, sortLots, activeCount, type PublicFilters } from "@/lib/public-filters";
import { FACT_OPTIONS, FEATURES, legalFor, type PropertyType, type PublicLot } from "@/lib/types";
import { LotImage } from "./art";
import { filterChips } from "./explorer";
import { ICONS } from "./filter-panel";
import { Icon, Logo, type IconName } from "./icons";
import { InstallBanner } from "./install";
import { LegalLinks } from "./legal";
import { SoonCard } from "./lots";
import { Modal } from "./modal";
import { BuyRequest, SellFlow } from "./sell-flow";
import { ThemeToggle } from "./theme-toggle";
import { Button, Keep, cn } from "./ui";
import { TYPE_EN, TypeName } from "./lang-toggle";

// The phone and tablet layout of the public pages (below lg), laid out like a car portal's mobile site:
// icon top bar, a finder panel over a banner, swipe rows of two-up cards, a bottom tab bar, and sheets for sort and filters.

export const browseHref = (p: Partial<PublicFilters>) => { const q = filtersToQuery({ ...NO_FILTERS, ...p }); return q ? `/browse?${q}` : "/browse"; };
const SHORT: Record<string, string> = { Plots: "Plot" };
/** Everyday words people type for each type, for the finder search. */
const ALIAS: Record<string, string> = { Apartment: "flat", "Independent villa": "villa", "Independent bungalow": "bungalow house", Plots: "plot land site" };
const inBands = (l: PublicLot, bands: number[]) => bands.some((i) => price(l) >= BUDGET[i] && price(l) < BUDGET[i + 1]);
const TypeIcon = ({ t, className = "size-6" }: { t: string; className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("shrink-0 fill-none stroke-current", className)} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[t]} /></svg>
);
const noBar = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
const iconBtn = "grid size-11 shrink-0 place-items-center rounded-full text-ink no-underline hover:bg-sheet";

/** "Closes in 2h 5m" or "Opens in 1d 4h"; red in a live auction's last hour. */
function Timing({ l, now, className }: { l: PublicLot; now: number; className?: string }) {
  if (!now) return <span className={className}>…</span>;
  const opens = now < l.start;
  return <span className={cn(className, !opens && l.end - now < 3_600_000 ? "font-semibold text-brick" : opens ? "text-muted" : "text-live")}><span key={+opens}>{opens ? "Opens in" : "Closes in"}</span> <span translate="no" className="whitespace-nowrap">{left((opens ? l.start : l.end) - now)}</span></span>;
}

/** A lot card: two-up in a swipe row, or (`wide`) a list row, CarWale search-result style: photo left, details right, five or six to a screen. */
export function MobileCard({ lot: l, now, wide, tag }: { lot: PublicLot; now: number; wide?: boolean; tag?: ReactNode }) {
  const area = areaOf(l);
  const specs = [area ? `${area.toLocaleString("en-IN")} sq ft` : "", l.participants ? `${l.participants} ${l.participants === 1 ? "bidder" : "bidders"}` : "No bids yet"].filter(Boolean).join(" | ");
  const cost = <span className="tabular-nums"><span translate="no" className="whitespace-nowrap">{inrShort(price(l))}</span><small key={+!!l.highest} className="ml-1.5 text-xs font-normal text-muted">{l.highest ? "highest bid" : "starting"}</small></span>;
  if (wide) return (
    <Link href={`/auctions/${l.id}`} className="flex min-w-0 gap-3 rounded-[12px] border border-line bg-sheet p-2 text-ink no-underline">
      <div className="relative w-[38%] max-w-44 shrink-0"><LotImage lot={l} className="aspect-[4/3] w-full !rounded-[8px]" />{tag && <span className="absolute left-1 top-1 [&>*]:text-[11px]">{tag}</span>}</div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 py-0.5 pr-1">
        <b className="line-clamp-2 text-[14px] font-normal leading-snug">{l.title}</b>
        <span key={specs} className="truncate text-xs text-muted">{specs}</span>
        <span className="mt-auto text-base font-bold">{cost}</span>
        <Timing l={l} now={now} className="text-xs" />
      </div>
    </Link>
  );
  return (
    <Link href={`/auctions/${l.id}`} className="flex w-[calc(50%-6px)] min-w-0 shrink-0 snap-start flex-col overflow-hidden rounded-[12px] border border-line bg-sheet text-ink no-underline sm:w-[calc(33.333%-8px)]">
      <div className="relative"><LotImage lot={l} className="aspect-[16/9] w-full !rounded-none" />{tag && <span className="absolute left-2 top-2">{tag}</span>}</div>
      <div className="grid gap-0.5 px-2 py-2">
        <b className="truncate text-[15px] font-normal">{l.title}</b>
        <span className="text-sm">{cost}</span>
        <Timing l={l} now={now} className="text-xs" />
      </div>
    </Link>
  );
}

export const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div tabIndex={0} aria-label={label} className={cn("-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1", noBar)}>{children}</div>
);
const Skeletons = () => <>{[0, 1].map((i) => <div key={i} aria-hidden="true" className="aspect-[4/5] w-[calc(50%-6px)] shrink-0 animate-pulse rounded-[12px] border border-line bg-sheet" />)}</>;
const H2 = ({ children, more }: { children: ReactNode; more?: ReactNode }) => <div className="mb-3 flex items-baseline justify-between gap-3"><h2 className="font-display text-[18px] leading-tight">{children}</h2>{more}</div>;
const Sub = ({ children }: { children: ReactNode }) => <h3 className="mb-2.5 flex items-center gap-2 font-sans text-[15px] font-medium before:h-4 before:w-1 before:rounded-full before:bg-live">{children}</h3>;
const More = ({ href, children = "View all" }: { href: string; children?: ReactNode }) => <Link href={href} className="shrink-0 text-[13px] font-semibold text-live no-underline">{children}</Link>;

/** Underlined tabs, as on the budget and "upcoming" blocks. */
export function UTabs({ tabs, value, onPick, label }: { tabs: string[]; value: number; onPick: (i: number) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className={cn("-mx-4 mb-3 flex gap-6 overflow-x-auto border-b border-line px-4", noBar)}>
      {tabs.map((t, i) => <button key={t} type="button" role="tab" aria-selected={i === value} onClick={() => onPick(i)} className={cn("h-[39px] shrink-0 whitespace-nowrap text-[13px]", i === value ? "font-semibold text-ink shadow-[inset_0_-3px_var(--live)]" : "text-muted")}>{t}</button>)}
    </div>
  );
}

/** Outlined pills; the chosen one gets a thicker coloured outline. */
function Pills({ items, value, onPick, label }: { items: [string, ReactNode][]; value: string; onPick: (v: string) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className={cn("-mx-4 mb-3 flex gap-2.5 overflow-x-auto px-4", noBar)}>
      {items.map(([v, l]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onPick(v)} className={cn("min-h-8 shrink-0 whitespace-nowrap rounded-full border px-5 text-[13px]", v === value ? "border-2 border-live px-[19px] font-semibold text-live" : "border-line-strong")}>{l}</button>)}
    </div>
  );
}

/** A native city dropdown laid invisibly over whatever shows the city (an icon, or the underlined name). */
function CityPick({ value, onChange, lots, label, children, className }: { value: string; onChange: (v: string) => void; lots: { city: string }[]; label?: string; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false), [find, setFind] = useState("");
  const cities = [...new Set(lots.map((l) => l.city))].sort();
  const shown = cities.filter((c) => c.toLowerCase().includes(find.trim().toLowerCase()));
  const pick = (c: string) => { onChange(c); setOpen(false); setFind(""); };
  const row = (c: string, name: string, n: number) => (
    <li key={c}><button type="button" role="radio" aria-checked={value === c} onClick={() => pick(c)} className={cn("flex min-h-13 w-full items-center gap-3 border-t border-line px-6 py-3 text-left", value === c && "font-semibold text-live")}>
      <span className="flex-1">{name}</span><small className="text-muted tabular-nums">{n}</small>{value === c && <Icon name="check" className="size-5" />}
    </button></li>
  );
  return (
    <>
      <button type="button" aria-label={label ?? `City: ${value || "all cities"}`} onClick={() => setOpen(true)} className={className}>{children}</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Select city" place="bottom">
        {cities.length > 6 && <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search city" aria-label="Search city" className="mb-3 min-h-11 w-full rounded-full border border-line-strong bg-paper px-4 text-sm outline-none focus:border-ink focus:ring-3 focus:ring-line" />}
        <ul role="radiogroup" aria-label="City" className="-mx-6 -mb-6">
          {!find && row("", "All cities", lots.length)}
          {shown.map((c) => row(c, c, lots.filter((l) => l.city === c).length))}
          {!shown.length && <li className="border-t border-line px-6 py-4 text-sm text-muted">No properties in a city by that name yet.</li>}
        </ul>
      </Modal>
    </>
  );
}

const TABS: [href: string, label: string, icon: IconName][] = [["/", "Home", "home"], ["/browse", "Browse", "list"], ["/login", "Log in", "user"]]; // selling starts from the Buy / Sell switch on Home

/** The tab bar of the public pages on phones and tablets. The lot page has its own bid bar instead. */
export function BottomNav() {
  const path = usePathname();
  if (/^\/(lot|auctions)\//.test(path)) return null;
  const on = (href: string) => (href === "/" ? path === "/" || path === "/welcome" : path === href);
  return (
    <>
      <div className="h-[62px] lg:hidden" aria-hidden="true" />
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 rounded-t-[12px] border-t border-line bg-sheet pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_8px_var(--shadow)] lg:hidden">
        {TABS.map(([href, label, icon]) => (
          <Link key={label} href={href} aria-current={on(href) ? "page" : undefined} className={cn("grid h-[62px] content-center justify-items-center gap-0.5 text-[12px] no-underline", on(href) ? "font-semibold text-live" : "text-ink-2")}>
            <span className={cn("grid h-6.5 w-13 place-items-center rounded-full", on(href) && "bg-leaf-soft")}><Icon name={icon} className="size-5" /></span>{label}
          </Link>
        ))}
      </nav>
    </>
  );
}

/** A section of the budget block: optional underlined tabs (price ranges), type pills, a swipe row, and a link to all of them. */
function BudgetBlock({ title, ranges: allRanges, pool, now, city }: { title: string; ranges: [string, number[]][]; pool: PublicLot[] | undefined; now: number; city: string }) {
  const [picked, setR] = useState(0), [t, setT] = useState("");
  const ranges = pool ? allRanges.filter(([, b]) => pool.some((l) => inBands(l, b))) : allRanges; // only price ranges that have something in them
  if (!ranges.length) return null;
  const r = ranges[picked] ? picked : 0;
  const inRange = (pool ?? []).filter((l) => inBands(l, ranges[r][1]));
  const types = TYPES.filter((x) => inRange.some((l) => l.type === x));
  const type = types.includes(t) ? t : types[0] ?? "";
  const list = inRange.filter((l) => l.type === type);
  return (
    <div className="mb-6">
      <Sub>{title}</Sub>
      {ranges.length > 1 && <UTabs label={`${title}: price range`} tabs={ranges.map((x) => x[0])} value={r} onPick={setR} />}
      {types.length > 1 && <Pills label={`${title}: property type`} items={types.map((x) => [x, <TypeName key={x} t={x} short />])} value={type} onPick={setT} />}
      <Row label={`${title}, swipe for more`}>{pool ? list.slice(0, 10).map((l) => <MobileCard key={l.id} lot={l} now={now} />) : <Skeletons />}</Row>
      {list.length > 0 && <div className="mt-2 text-right"><More href={browseHref({ city, type, bands: ranges[r][1] })}><span key={list.length}>View all {list.length} {list.length === 1 ? "auction" : "auctions"}</span></More></div>}
    </div>
  );
}

/** The landing page on phones and tablets. */
export function MobileHome({ lots, isError, refetch }: { lots?: PublicLot[]; isError: boolean; refetch: () => void }) {
  const now = useNow(), router = useRouter(), { data: soon } = useSoonLots();
  // The Sell tab opens this page with ?goal=sell; the Buy/Sell switch can change it after that.
  const urlGoal = useSearchParams().get("goal") === "sell" ? "sell" : "buy";
  const [g, setG] = useState({ url: urlGoal, v: urlGoal });
  if (g.url !== urlGoal) setG({ url: urlGoal, v: urlGoal });
  const buying = g.v === "buy", setGoal = (v: string) => setG({ url: urlGoal, v });
  const [city, setCity] = useState(""), [menu, setMenu] = useState(false), [q, setQ] = useState("");
  const [all, setAll] = useState<PublicFilters | null>(null), [tab, setTab] = useState<FilterTab>("city");

  const cities = useMemo(() => [...new Set((lots ?? []).map((l) => l.city))].sort(), [lots]);
  const pool = lots?.filter((l) => !city || l.city === city);
  const live = now ? (pool ?? []).filter((l) => l.start <= now) : [];
  const closing = [...live].sort((a, b) => a.end - b.end);
  const ready = !!lots && !!now; // until then, sections show their loading state rather than disappearing
  const upcoming = now ? (pool ?? []).filter((l) => l.start > now).sort((a, b) => a.start - b.start) : [];
  const count = (p: Partial<PublicFilters>) => (pool ?? []).filter((l) => matchesFilters(l, { ...NO_FILTERS, ...p }, now)).length;
  const openTypes = TYPES.filter((t) => !ready || count({ type: t }) > 0);

  const typed = q.trim().toLowerCase();
  const hits: [string, Partial<PublicFilters>, number][] = !typed ? [] : [
    ...cities.filter((c) => c.toLowerCase().includes(typed)).map((c): [string, Partial<PublicFilters>, number] => [c, { city: c }, (lots ?? []).filter((l) => l.city === c).length]),
    ...TYPES.filter((t) => `${t} ${ALIAS[t]}`.toLowerCase().includes(typed)).map((t): [string, Partial<PublicFilters>, number] => [`${SHORT[t] ?? t}${city ? ` in ${city}` : ""}`, { city, type: t }, count({ type: t })]),
  ].slice(0, 6);
  const search = (e: { preventDefault(): void }) => {
    e.preventDefault();
    const s = q.trim().toLowerCase().replace(/s$/, "");
    const c = cities.find((x) => x.toLowerCase().startsWith(s));
    const t = s ? TYPES.find((x) => `${x} ${ALIAS[x]}`.toLowerCase().includes(s)) : undefined;
    router.push(browseHref({ city: (s && c) || city, type: t ?? "" }));
  };

  return (
    <div className="bg-paper pb-4 text-ink lg:hidden">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-0.5 bg-paper/95 px-1.5 backdrop-blur">
        <button type="button" aria-label="Menu" onClick={() => setMenu(true)} className={iconBtn}><Icon name="menu" className="size-6" /></button>
        <Link href="/" translate="no" className="mr-1 flex min-w-0 flex-1 items-center gap-2 font-display text-base font-semibold text-ink no-underline"><Logo className="h-6 w-auto shrink-0" /><span className="truncate">Assets eAuction</span></Link>
        <Link href="/login" aria-label="Log in" className={iconBtn}><Icon name="user" className="size-6" /></Link>
      </header>

      {/* The first screen: photo, title and search card fill the space between the top bar and the tab bar. Longer text makes this block taller instead of running under the card. */}
      <div className="relative flex min-h-[calc(100svh-130px-env(safe-area-inset-bottom))] flex-col justify-end pt-16">
        <div className="absolute inset-x-1.5 bottom-[60px] top-0 overflow-hidden rounded-[12px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/demo/p27.jpg" alt="" fetchPriority="high" className="size-full object-cover object-[50%_30%]" />
          <span className="absolute inset-x-0 bottom-0 h-[85%] bg-gradient-to-t from-black/85 from-40% via-black/60 via-70% to-transparent" />
        </div>
        <div key={+buying} className="relative mb-4 grid gap-2 px-[22px] text-white">
          <h1 translate={buying ? "no" : undefined} className={cn("font-[family-name:var(--font-urbanist)] font-bold text-[#F7FFF9] [text-shadow:0_1px_8px_rgb(0_0_0/.55)] [text-wrap:balance]", !buying ? "text-[26px] leading-[1.15] tracking-[-0.025em]" : "text-[length:min((100vw_-_44px)/10.2,40px)] leading-[1.15] tracking-[-0.025em]")}>{buying ? "An auction portal to buy and sell verified, high-quality properties" : "Sell your property to verified bidders, live."}</h1>
        </div>

        <section aria-labelledby="m-find" className="relative z-10 mx-4 rounded-[16px] border border-line bg-sheet p-4 shadow-[0_4px_12px_var(--shadow)]">
        <h2 id="m-find" className="font-display text-[20px] leading-tight">{buying ? "Find your right property" : "Sell your property"}</h2>
        <form role="search" onSubmit={search} className="mt-3 flex min-h-10 items-center gap-2 rounded-full border border-line-strong p-0.5 pr-1.5 focus-within:border-ink focus-within:ring-3 focus-within:ring-line">
          <div role="tablist" aria-label="Your goal" className="flex shrink-0 rounded-full bg-paper p-0.5">
            {(["buy", "sell"] as const).map((k) => <button key={k} type="button" role="tab" aria-selected={(k === "buy") === buying} onClick={() => setGoal(k)} className={cn("h-[31px] rounded-full px-3 text-[13px] font-semibold capitalize", (k === "buy") === buying ? "bg-live text-on-live" : "text-ink-2")}>{k}</button>)}
          </div>
          {buying ? <>
            <input type="search" aria-label="City or property type" aria-controls="m-find-list" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} placeholder="City or type" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden" />
            <button type="submit" aria-label="Search" className="grid size-9 shrink-0 place-items-center rounded-full"><Icon name="search" /></button>
          </> : <span className="truncate text-sm text-muted">Sell your property at auction</span>}
        </form>
        {/* suggestions as you type, in place of the browser's own list (which drew a second dropdown inside the pill) */}
        {buying && hits.length > 0 && <ul id="m-find-list" aria-label="Suggestions" className="mt-2 overflow-hidden rounded-[12px] border border-line">{hits.map(([label, p, n]) => (
          <li key={label}><Link href={browseHref(p)} className="flex min-h-12 items-center gap-3 border-t border-line px-4 text-sm text-ink no-underline first:border-t-0">
            {p.type ? <span className="text-live"><TypeIcon t={p.type} className="size-5" /></span> : <Icon name="pin" className="size-5 text-live" />}
            <span className="flex-1">{p.type ? <><TypeName t={p.type} short />{p.city ? ` in ${p.city}` : ""}</> : label}</span><small className="text-muted tabular-nums">{n}</small>
          </Link></li>
        ))}</ul>}
        {buying
          ? <button type="button" onClick={() => { setTab("city"); setAll({ ...NO_FILTERS, city }); }} className="mt-3 flex h-8 w-max items-stretch overflow-hidden rounded-[8px] border border-line text-sm">
              <span className="grid w-8 place-items-center border-r border-line bg-leaf-soft text-live"><Icon name="filter" className="size-4" /></span><span className="grid place-items-center pl-2 pr-3">All filters</span>
            </button>
          : <div className="mt-4"><SellFlow /></div>}
      </section>
      </div>

      {/* Tucked behind the card at rest; once the card scrolls away it stays under the top bar. Zero height, so the line can wrap to any length without moving the page. */}
      {buying && <div className="sticky top-[60px] z-[5] mx-5 -mt-[120px] mb-[120px] h-0"><p translate="no" className="absolute inset-x-0 top-0 flex items-center justify-center gap-1.5 rounded-[14px] bg-live px-3 py-1.5 text-on-live shadow-[0_2px_8px_var(--shadow)]"><Icon name="check" className="size-4 shrink-0" /><span className={"font-semibold leading-snug text-[13px]"}>An auction portal to buy and sell verified, high-quality properties</span></p></div>}

      <div className="mt-3"><InstallBanner /></div>

      {isError && <p className="mx-4 mt-6 rounded-m border border-line bg-sheet p-4 text-sm">Auctions did not load. <button type="button" className="font-semibold text-live underline" onClick={() => refetch()}>Try again</button></p>}

      {!buying ? <SellerSections live={closing} now={now} onBuy={() => { setGoal("buy"); scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }} /> : <div className="grid grid-cols-[minmax(0,1fr)] px-4 [&>section]:pt-7">
        {(!pool || pool.length > 0) && <section aria-label="Popular auctions by budget">
          <H2>Popular auctions by budget</H2>
          <BudgetBlock title="Under ₹50 lakh" ranges={[["Under ₹50 L", [0, 1, 2]]]} pool={pool} now={now} city={city} />
          <BudgetBlock title="Above ₹50 lakh" ranges={[["₹50 L–1 Cr", [3]], ["₹1–2 Cr", [4]], ["Above ₹2 Cr", [5, 6]]]} pool={pool} now={now} city={city} />
          <div className="flex items-center gap-1 text-xs text-muted">Showing auctions in <CityPick value={city} onChange={setCity} lots={lots ?? []} className="flex items-center gap-1 font-semibold text-live">{city || "all cities"}<Icon name="edit" className="size-3.5" /></CityPick></div>
        </section>}

        {(!ready || closing.length > 0) && <section aria-label="Closing soon">
          <H2 more={<More href={browseHref({ city, closing: "24" })} />}>Closing soon</H2>
          <Row label="Closing soon, swipe for more">{ready ? closing.slice(0, 10).map((l) => <MobileCard key={l.id} lot={l} now={now} />) : <Skeletons />}</Row>
        </section>}

        {openTypes.length > 0 && <section aria-label="All property types">
          <H2>All property types</H2>
          <div className="grid grid-cols-2 gap-2.5">
            {openTypes.map((t) => (
              <Link key={t} href={browseHref({ city, type: t })} className="flex items-center gap-3 rounded-[12px] border border-line bg-sheet p-3.5 text-ink no-underline">
                <span className="text-live"><TypeIcon t={t} className="size-7" /></span>
                <span className="grid min-w-0"><b className="text-sm font-semibold leading-snug"><TypeName t={t} short /></b><small key={lots ? count({ type: t }) : -1} className="text-xs text-muted">{lots ? `${count({ type: t })} open` : "…"}</small></span>
              </Link>
            ))}
          </div>
        </section>}

        {(!ready || upcoming.length > 0) && <section aria-label="Auctions starting soon">
          <H2>Auctions starting soon</H2>
          <Row label="Upcoming auctions, swipe for more">{ready ? upcoming.slice(0, 10).map((l) => <MobileCard key={l.id} lot={l} now={now} />) : <Skeletons />}</Row>
        </section>}

        {!!soon?.length && (
          <section aria-label="Yet to be scheduled">
            <H2>Yet to be scheduled</H2>
            <Row label="Properties yet to be scheduled, swipe for more">{soon.map((l) => <SoonCard key={l.id} lot={l} className="w-[calc(50%-6px)] shrink-0 snap-start sm:w-[calc(33.333%-8px)]" />)}</Row>
          </section>
        )}

        {cities.length > 0 && (
          <section aria-label="Auctions by city">
            <H2>Auctions by city</H2>
            <div className="grid grid-cols-4 gap-x-2 gap-y-4">
              {cities.slice(0, 8).map((c) => {
                const here = sortLots((lots ?? []).filter((l) => l.city === c), "hot"); // the city's busiest auction is its picture
                return (
                  <Link key={c} href={browseHref({ city: c })} className="grid justify-items-center gap-1 text-center text-xs text-ink no-underline">
                    <LotImage lot={here[0]} className="size-16 !rounded-full border border-line" />
                    <span className="mt-0.5 w-full truncate font-semibold">{c}</span>
                    <span className="text-muted">{here.length} {here.length === 1 ? "auction" : "auctions"}</span>
                  </Link>
                );
              })}
            </div>
            {cities.length > 8 && <div className="mt-4 text-center"><More href="/browse">Explore all cities</More></div>}
          </section>
        )}

        {/* one card for both asks: a buyer who found nothing, and someone who wants to sell */}
        <section aria-labelledby="m-help" className="rounded-[12px] border border-line bg-sheet p-4">
          <h2 id="m-help" className="font-display text-[22px] font-semibold leading-tight">We can help</h2>
          <div className="mt-3 grid gap-2 border-t border-line pt-3">
            <h3 className="font-sans text-base font-semibold">Can&apos;t find the right property?</h3>
            <p className="text-sm text-muted">Tell us what you want. We will call you when one comes up.</p>
            <BuyRequest className="mt-1 w-full" />
          </div>
          <div className="mt-4 grid gap-2 border-t border-line pt-3">
            <h3 className="font-sans text-base font-semibold">Want to sell your property?</h3>
            <p className="text-sm text-muted">List it for a live auction with verified bidders.</p>
            <Button variant="secondary" className="mt-1" onClick={() => { setGoal("sell"); scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }}>Sell your property</Button>
          </div>
        </section>
      </div>}

      <footer className="mt-10 grid justify-items-center gap-2 border-t border-line px-4 py-6 text-center text-sm text-muted"><LegalLinks copyright /></footer>

      {all && <AllFilters open onClose={() => setAll(null)} f={all} setF={(v) => setAll((o) => typeof v === "function" ? v(o ?? NO_FILTERS) : v)} lots={lots ?? []}
        total={(lots ?? []).filter((l) => matchesFilters(l, all, now)).length} tab={tab} setTab={setTab} onShow={(nf) => router.push(browseHref(nf ?? all))} />}

      <Modal open={menu} onClose={() => setMenu(false)} title="Menu" place="left">
        <nav aria-label="Menu" className="-mx-6 grid" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setMenu(false); }}>
          {([["/", "Home"], ["/browse", "All auctions"], ["/?goal=sell", "Sell your property"], ["/get-verified", "Get verified to bid"], ["/login", "Log in"], ["/terms", "Terms of Use"], ["/privacy", "Privacy Notice"]] as const).map(([href, label]) => (
            <Link key={href} href={href} className="flex min-h-12 items-center border-t border-line px-6 text-ink no-underline">{label}</Link>
          ))}
          <div className="flex items-center justify-between border-t border-line px-6 py-3"><span>Theme</span><ThemeToggle /></div>
        </nav>
      </Modal>
    </div>
  );
}

/** The landing body when Sell is chosen: how selling works, why an auction here, how listings look, and the questions sellers ask. */
function SellerSections({ live, now, onBuy }: { live: PublicLot[]; now: number; onBuy: () => void }) {
  const steps: [string, string][] = [
    ["Tell us about the property", "Send the form above. The team calls you to agree the starting price and the auction dates."],
    ["We check the papers and list it", "Legal documents are checked before the listing goes up with photos and details."],
    ["Verified bidders bid live", "Only bidders who are verified and have paid earnest money can bid. A late bid extends the close."],
    ["The winner pays on a fixed timeline", "25% of the price within 48 hours of the close, the balance within 15 days after that."],
  ];
  const why: [IconName, string, string][] = [
    ["user", "Serious buyers only", "Every bidder is verified and pays earnest money (EMD) before placing a bid."],
    ["clock", "Open, live bidding", "Bids are public as they happen, so the price is set by competition, not a single offer."],
    ["tag", "Paid on time", "Fixed deadlines: 25% in 48 hours, the rest in 15 days."],
  ];
  const faqs: [string, string][] = [
    ["Who can bid on my property?", "Only bidders the team has verified, and only after their earnest money for your auction is confirmed."],
    ["When do I get the money?", "The highest bidder pays 25% of the price within 48 hours of the close and the balance within 15 days after that."],
    ["Which documents should I have?", "For a plot: encumbrance certificate, patta, chitta or khata, and the NA conversion order if any. For a building: OC or CC, and DTCP or RERA approval. Send what you have; the team will tell you what is missing."],
    ["Do I need an account to sell?", "No. Send the form above and the team contacts you. Accounts are for bidders."],
  ];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] px-4 [&>section]:pt-7">
      <section aria-labelledby="m-steps">
        <H2><span id="m-steps">How selling works</span></H2>
        <ol className="grid">{steps.map(([t, d], i) => (
          <li key={t} className="grid grid-cols-[2rem_1fr] gap-3">
            <span className="flex flex-col items-center"><b className="grid size-8 place-items-center rounded-full bg-live text-sm text-on-live">{i + 1}</b>{i < steps.length - 1 && <i className="w-0.5 flex-1 bg-line" />}</span>
            <span className="grid gap-0.5 pb-5 pt-1"><b className="text-sm font-semibold">{t}</b><span className="text-sm text-muted">{d}</span></span>
          </li>
        ))}</ol>
      </section>

      <section aria-labelledby="m-why">
        <H2><span id="m-why">Why sell at auction here</span></H2>
        <div className="grid gap-2.5">{why.map(([icon, t, d]) => (
          <div key={t} className="flex gap-3 rounded-[12px] border border-line bg-sheet p-3.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-leaf-soft text-live"><Icon name={icon} className="size-5" /></span>
            <span className="grid gap-0.5"><b className="text-sm font-semibold">{t}</b><span className="text-sm text-muted">{d}</span></span>
          </div>
        ))}</div>
      </section>

      {live.length > 0 && (
        <section aria-labelledby="m-look">
          <H2 more={<More href="/browse" />}><span id="m-look">How your listing will look</span></H2>
          <Row label="Live auctions, swipe for more">{live.slice(0, 8).map((l) => <MobileCard key={l.id} lot={l} now={now} />)}</Row>
        </section>
      )}

      <section aria-labelledby="m-faq">
        <H2><span id="m-faq">Questions sellers ask</span></H2>
        <div className="overflow-hidden rounded-[12px] border border-line bg-sheet">{faqs.map(([q, a]) => (
          <details key={q} className="group border-t border-line first:border-t-0">
            <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">{q}<Icon name="chevron" className="size-4 shrink-0 transition-transform group-open:rotate-180" /></summary>
            <p className="px-4 pb-4 text-sm text-muted">{a}</p>
          </details>
        ))}</div>
      </section>

      <section aria-label="Buy instead">
        <div className="grid gap-2 rounded-[12px] border border-line bg-sheet p-4">
          <h2 className="font-display text-[18px] leading-tight">Looking to buy instead?</h2>
          <p className="text-sm text-muted">Browse live auctions and get verified to bid.</p>
          <Button variant="secondary" className="mt-1" onClick={onBuy}>See live auctions</Button>
        </div>
      </section>
    </div>
  );
}

const PAGE = 10;

/** The Browse list on phones and tablets: title, city, Sort and All filters in the top bar, removable filter chips under it, full-width cards. */
export function MobileBrowse({ lots, isError, refetch, f, setF }: { lots?: PublicLot[]; isError: boolean; refetch: () => void; f: PublicFilters; setF: (u: PublicFilters | ((o: PublicFilters) => PublicFilters)) => void }) {
  const now = useNow();
  const [sort, setSort] = useState("hot"), [shown, setShown] = useState(PAGE), [sheet, setSheet] = useState<"" | "sort" | "filter">(""), [tab, setTab] = useState<FilterTab>("city");
  const openFilter = (t: FilterTab = tab) => { setTab(t); setSheet("filter"); };
  const patch = (p: Partial<PublicFilters>) => { setF((o) => ({ ...o, ...p })); setShown(PAGE); };
  const { data: soonAll } = useSoonLots();
  // one list of properties: auctions first (in the chosen order), then the ones whose auction is not scheduled yet
  const list = useMemo(() => {
    const m = sortLots((lots ?? []).filter((l) => matchesFilters(l, f, now)), sort);
    return [...(sort === "new" ? m.sort((a, b) => b.start - a.start) : m).map((l) => <MobileCard key={l.id} lot={l} now={now} wide />),
      ...(soonAll ?? []).filter((s) => soonMatches(s, f)).map((l) => <SoonCard key={l.id} lot={l} />)];
  }, [lots, soonAll, f, sort, now]);
  const sorts = [...SORTS, ["new", "Newly listed"]] as const;
  const chips = filterChips(f, patch), n = activeCount(f) + (f.type ? 1 : 0);
  const quick = "min-h-9 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-sm";

  return (
    <div className="bg-paper text-ink lg:hidden">
      <header className="sticky top-0 z-20 border-b border-line bg-sheet">
        <div className="flex h-14 items-center gap-3 pl-4">{/* a tab of its own, so no back arrow: Home is in the tab bar */}
          <div className="mr-auto grid min-w-0 leading-tight">
            <h1 key={f.type} className="truncate font-sans text-base font-semibold">{f.type ? TYPE_EN[f.type] ?? f.type : "Properties"}</h1>
            {/* the second line says how many and where, and changes the city: CarWale's "Used cars in Chennai ▾" */}
            <CityPick value={f.city} onChange={(v) => patch({ city: v })} lots={[...(lots ?? []), ...(soonAll ?? [])]} className="flex min-w-0 items-center gap-1 text-left text-[13px] text-muted">
              <Icon name="pin" className="size-3.5 shrink-0" /><span key={`${list.length}|${f.city}|${!!lots}`} className="truncate" aria-live="polite">{lots ? `${list.length} ${list.length === 1 ? "property" : "properties"}` : "Loading"} in <b className="font-semibold text-live">{f.city || "all cities"}</b></span><Icon name="chevron" className="size-3.5 shrink-0 text-live" />
            </CityPick>
          </div>
          <button type="button" onClick={() => setSheet("sort")} aria-label="Sort" className="grid size-8 shrink-0 place-items-center rounded-[8px] border border-line-strong"><Icon name="sort" className="size-4" /></button>
          <button type="button" onClick={() => openFilter()} className="-ml-1 mr-4 flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] border border-line-strong px-3 text-[13px] font-semibold"><Icon name="filter" className="size-4" />All filters{n > 0 && <span className="grid size-5 place-items-center rounded-full bg-live text-xs text-on-live">{n}</span>}</button>
        </div>
        {/* the filters in use, each removable; the row only shows when there are some */}
        {chips.length > 0 && <div className={cn("flex gap-2 overflow-x-auto px-4 pb-2.5", noBar)}>
          {chips.map(([t, off]) => <button key={t} type="button" onClick={off} aria-label={`Remove ${t}`} className={cn(quick, "border-live bg-leaf-soft font-semibold text-live")}>{t} ✕</button>)}
        </div>}
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 px-4 py-4">
        <p className="text-[13px] text-muted"><Link href="/login?next=%2F" className="font-semibold">Log in</Link> to bid and see auctions you are invited to.</p>
        {isError ? <p className="rounded-m border border-line bg-sheet p-4 text-sm">Auctions did not load. <button type="button" className="font-semibold text-live underline" onClick={() => refetch()}>Try again</button></p>
          : !lots ? [0, 1].map((i) => <div key={i} aria-label="Loading auctions" className="h-80 animate-pulse rounded-[12px] border border-line bg-sheet" />)
          : !list.length ? <div className="grid justify-items-center gap-3 rounded-[12px] border border-line bg-sheet px-4 py-10 text-center"><b>No properties match</b><span className="text-sm text-muted">Loosen a filter, or see everything.</span><Button variant="secondary" onClick={() => { setF(NO_FILTERS); setShown(PAGE); }}>Clear all filters</Button></div>
          : <div className="grid gap-2.5">{list.slice(0, shown)}</div>}
        {list.length > shown && <Button variant="secondary" onClick={() => setShown(shown + PAGE)}><span key={list.length - shown}>Show more ({list.length - shown} left)</span></Button>}
      </div>
      <footer className="grid justify-items-center gap-2 border-t border-line px-4 py-6 text-center text-sm text-muted"><LegalLinks copyright /></footer>

      <Modal open={sheet === "sort"} onClose={() => setSheet("")} title="Sort by" place="bottom">
        <div role="radiogroup" aria-label="Sort by" className="-mx-6 -mb-6">
          {sorts.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={sort === v} onClick={() => { setSort(v); setShown(PAGE); setSheet(""); }} className={cn("flex min-h-13 w-full items-center justify-between border-t border-line px-6 py-3.5 text-left", sort === v && "font-semibold text-live")}>{l}{sort === v && <Icon name="check" />}</button>)}
        </div>
      </Modal>
      <AllFilters open={sheet === "filter"} onClose={() => setSheet("")} f={f} setF={(v) => { setF(v); setShown(PAGE); }} lots={lots ?? []} total={list.length} tab={tab} setTab={setTab} />
    </div>
  );
}

export type FilterTab = "city" | "type" | "budget" | "bhk" | "features" | "area" | "facing" | "shastra" | "age" | "avail" | "legal" | "status" | "closing" | "emd" | "bids";
type Opt = readonly [string, string];
/** The filters that only some property types have. */
const TYPE_TABS = ["bhk", "features", "facing", "age", "avail"] as const;
const opts = (xs: readonly string[]): Opt[] => xs.map((x) => [x, x]);
const noAny = (xs: readonly Opt[]) => xs.filter(([v]) => v);

/**
 * CarWale's all-filters page, over the whole screen: the filter names grouped down the left, the chosen one's options on the
 * right as tick rows with how many auctions each would leave, and Clear all | Show N at the foot. Only the filters that fit the
 * chosen property type are listed (a plot has a land type, not bedrooms). Browse applies changes as they are made; the
 * landing page opens /browse with them (`onShow`).
 */
export function AllFilters({ open, onClose, f, setF, lots, total, tab, setTab, onShow, withSoon = true }: {
  open: boolean; onClose: () => void; f: PublicFilters; setF: (u: PublicFilters | ((o: PublicFilters) => PublicFilters)) => void; lots: PublicLot[];
  total: number; tab: FilterTab; setTab: (t: FilterTab) => void; onShow?: (f?: PublicFilters) => void; withSoon?: boolean;
}) {
  const now = useNow();
  const [find, setFind] = useState("");
  const patch = (p: Partial<PublicFilters>) => setF((o) => ({ ...o, ...p }));
  const { data: soonAll } = useSoonLots();
  const soon = withSoon ? soonAll ?? [] : [];
  // how many properties a choice would leave: auctions plus yet-to-be-scheduled ones
  const count = (p: Partial<PublicFilters>) => lots.filter((l) => matchesFilters(l, { ...f, ...p }, now)).length + soon.filter((s) => soonMatches(s, { ...f, ...p })).length;
  const cfg = BY_TYPE[f.type] ?? {}, plot = f.type === "Plots";
  const cities = [...new Set([...lots, ...soon].map((l) => l.city))].sort();
  const notForSoon = (k: string) => f.status === "soon" && AUCTION_TABS.includes(k); // greyed: yet-to-be-scheduled properties have no price or dates
  const all = withSoon ? count({}) : total, noun = withSoon ? ["property", "properties"] : ["auction", "auctions"];

  type Tab = [FilterTab, string, number];
  const when = (ok: unknown, t: Tab): Tab[] => (ok ? [t] : []);
  const groups: [string, Tab[]][] = [
    ["Basic filters", [["city", "City", +!!f.city], ["type", "Property type", +!!f.type], ["budget", "Budget", +!!f.bands.length], ...when(cfg.bhk, ["bhk", "Bedrooms", +!!f.bhk])]],
    ["Property details", [
      ...when(f.type, ["features", plot ? "Land type" : "Amenities", f.feats.length]), ["area", plot ? "Plot area" : "Built-up area", f.area.length],
      ...when(cfg.facing, ["facing", "Facing", +!!f.facing]), ["shastra", "Shastra", f.shastra.length],
      ...when(!plot, ["age", "Property age", f.age.length]), ...when(!plot, ["avail", "Possession status", f.avail.length]), ["legal", "Legal documents", f.legal.length],
    ]],
    ["Auction", [["status", "Auction status", +!!f.status], ["closing", "Closes within", +!!f.closing], ["emd", "Earnest money (EMD)", +!!f.emdMax], ["bids", "Bids", +f.bidded]]],
  ];
  const cur = groups.some(([, t]) => t.some(([k]) => k === tab)) ? tab : "type"; // a tab that went away (bedrooms after the type changes) shows the type

  // one pick: tapping the picked row again clears it
  const one = (title: string, k: "city" | "bhk" | "closing" | "facing" | "emdMax" | "status", xs: readonly Opt[]) =>
    <Rows title={title} items={xs} on={(v) => f[k] === v} tap={(v) => patch({ [k]: f[k] === v ? "" : v })} count={(v) => count({ [k]: v })} />;
  const many = (title: string, k: "area" | "shastra" | "age" | "avail" | "legal", xs: readonly Opt[]) =>
    <Rows multi title={title} items={xs} on={(v) => f[k].includes(v)} tap={(v) => patch({ [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] })} count={(v) => count({ [k]: [v] })} />;
  const tick = (x: string) => {
    const feats = f.feats.includes(x) ? f.feats.filter((y) => y !== x) : [...f.feats, x];
    patch({ feats, legal: f.legal.filter((y) => legalFor(f.type as PropertyType, feats).includes(y)) }); // a legal paper the new choice rules out is dropped
  };
  // a new type clears the filters that belong to the old one
  const pickType = (t: string) => patch({ type: f.type === t ? "" : t, bhk: "", facing: "", feats: [], legal: [], avail: [], age: [] });

  const pane = {
    city: <>
      {cities.length > 6 && <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search city" aria-label="Search city" className="mb-2 min-h-11 w-full rounded-s border border-line-strong bg-paper px-3 text-sm outline-none focus:border-ink focus:ring-3 focus:ring-line" />}
      {one("Select city", "city", opts(cities.filter((c) => c.toLowerCase().includes(find.trim().toLowerCase()))))}
    </>,
    type: (
      <div className="grid gap-3">
        <h3 className="font-sans text-base font-semibold">Select property type</h3>
        <div className="grid grid-cols-2 gap-2.5">{TYPES.map((t) => (
          <button key={t} type="button" aria-pressed={f.type === t} onClick={() => pickType(t)}
            className={cn("grid justify-items-center gap-1 rounded-[12px] border-[1.5px] px-2 pb-2.5 pt-3 text-center text-sm font-semibold", f.type === t ? "border-live bg-leaf-soft text-live" : "border-line")}>
            <TypeIcon t={t} className="size-8" /><TypeName t={t} short /><small className="font-medium text-muted">({count({ type: t, bhk: "", facing: "", feats: [], legal: [], avail: [], age: [] })})</small>
          </button>
        ))}</div>
        {f.type && <p className="text-sm text-muted">More for {(SHORT[f.type] ?? f.type).toLowerCase()}: {groups.flatMap(([, t]) => t).filter(([k]) => (TYPE_TABS as readonly string[]).includes(k)).map(([k, l], i) => <span key={k}>{i > 0 && ", "}<button type="button" onClick={() => setTab(k)} className="font-semibold text-live underline">{l}</button></span>)}</p>}
      </div>
    ),
    budget: <BudgetPane f={f} patch={patch} lots={lots} now={now} />,
    bhk: one("Select bedrooms", "bhk", noAny(BHKS)),
    features: f.type ? <Rows multi title={plot ? "Select land type" : `Select ${(SHORT[f.type] ?? f.type).toLowerCase()} amenities`} items={opts(FEATURES[f.type as PropertyType])} on={(v) => f.feats.includes(v)} tap={tick} count={(v) => count({ feats: [...f.feats.filter((x) => x !== v), v] })} /> : null,
    area: many(plot ? "Select plot area" : "Select built-up area", "area", noAny(AREAS)),
    facing: one("Select facing", "facing", opts(factValues(lots, f.type, "Facing"))),
    shastra: many("Select shastra", "shastra", opts(FACT_OPTIONS.Shastra)),
    age: many("Select property age", "age", opts(FACT_OPTIONS.Age)),
    avail: many("Select possession status", "avail", opts(FACT_OPTIONS.Availability)),
    legal: many("Select legal documents", "legal", opts(f.type ? legalFor(f.type as PropertyType, f.feats) : FACT_OPTIONS.Legal)),
    status: <Rows title="Select auction status" items={noAny(withSoon ? STATUS : STATUS.filter(([v]) => v !== "soon"))} on={(v) => f.status === v} tap={(v) => patch({ status: f.status === v ? "" : v })} count={(v) => count({ status: v })} />,
    closing: one("Auction closes within", "closing", noAny(CLOSING)),
    emd: one("Select earnest money (EMD)", "emdMax", noAny(EMDS)),
    bids: <Rows multi title="Bids" items={[["1", "Only auctions that already have bids"]]} on={() => f.bidded} tap={() => patch({ bidded: !f.bidded })} count={() => count({ bidded: true })} />,
  }[cur];

  return (
    <Modal open={open} onClose={onClose} title="Filters" place="full"
      footer={<><Button variant="quiet" onClick={() => setF({ ...NO_FILTERS })}>Clear all</Button>{activeCount(f) + (f.type ? 1 : 0) === 0 ? <Button className="flex-1" disabled>Choose a filter to see {noun[1]}</Button>
        : all === 0 ? <BuyRequest f={f} className="flex-1" label="None yet? Tell us what you want" />
        : <Button className="flex-1" onClick={() => { onClose(); onShow?.(); }}><span key={all}>Show {all} {noun[all === 1 ? 0 : 1]}</span></Button>}</>}>
      <div role="tablist" aria-orientation="vertical" aria-label="Filters" className="w-1/3 max-w-56 shrink-0 overflow-y-auto border-r border-line bg-paper">
        {groups.map(([head, tabs]) => (
          <div key={head} role="presentation">
            <p role="presentation" className="bg-line/40 px-3 py-1 text-xs font-semibold text-muted">{head}</p>
            {tabs.map(([k, label, on]) => (
              <button key={k} type="button" role="tab" aria-selected={cur === k} onClick={() => setTab(k)}
                className={cn("flex min-h-12 w-full items-center justify-between gap-1 border-l-[3px] px-3 py-2.5 text-left text-[15px] leading-snug", cur === k ? "border-l-live bg-leaf-soft font-semibold text-live" : "border-l-transparent", notForSoon(k) && "opacity-45")}>
                {label}{on > 0 && <span className="grid size-5 shrink-0 place-items-center rounded-full bg-live text-xs text-on-live">{on}</span>}
              </button>
            ))}
          </div>
        ))}
      </div>
      <div role="tabpanel" className="min-w-0 flex-1 overflow-y-auto p-4">{notForSoon(cur) && <p className="mb-3 rounded-[10px] bg-paper p-3 text-sm text-muted">Not used for Yet to be scheduled: those properties have no price or dates yet.</p>}{pane}</div>
    </Modal>
  );
}

/** Options to tick, CarWale style: a box (round when only one can be picked), the name, and how many auctions it would leave. */
function Rows({ title, items, on, tap, count, multi }: { title: string; items: readonly Opt[]; on: (v: string) => boolean; tap: (v: string) => void; count: (v: string) => number; multi?: boolean }) {
  return (
    <div role={multi ? "group" : "radiogroup"} aria-label={title} className="grid">
      <h3 className="mb-2 font-sans text-base font-semibold">{title}</h3>
      {!items.length && <p className="text-sm text-muted">No auctions to choose from yet.</p>}
      {items.map(([v, l]) => {
        const sel = on(v), n = count(v);
        return (
          <button key={v} type="button" role={multi ? "checkbox" : "radio"} aria-checked={sel} onClick={() => tap(v)}
            className={cn("flex min-h-12 items-center gap-3 border-b border-line py-2.5 text-left text-sm", !n && !sel && "text-muted")}>
            <span className={cn("grid size-5 shrink-0 place-items-center border-2", multi ? "rounded-[5px]" : "rounded-full", sel ? "border-live bg-live text-on-live" : "border-line-strong")}>{sel && <Icon name="check" className="size-3.5" />}</span>
            <span className="flex-1">{l}</span><span className="text-xs text-muted">({n})</span>
          </button>
        );
      })}
    </div>
  );
}

const QUICK_BUDGETS: [string, number[]][] = [["Under ₹20 L", [0, 1]], ["₹20–50 L", [2]], ["₹50 L–1 Cr", [3]], ["₹1–2 Cr", [4]], ["₹2–5 Cr", [5]], ["Above ₹5 Cr", [6]]];

/**
 * CarWale's budget pane: Min and Max boxes, a vertical price ladder (cheapest at the bottom) where a tap sets one end of the
 * range, and the budgets people pick most. Each rung shows how many lots, passing the other filters, sit in that band.
 */
function BudgetPane({ f, patch, lots, now }: { f: PublicFilters; patch: (p: Partial<PublicFilters>) => void; lots: PublicLot[]; now: number }) {
  const others = lots.filter((l) => matchesFilters(l, { ...f, bands: [] }, now));
  const counts = BUDGET_BARS.map((_, i) => others.filter((l) => (l.highest ?? l.base) >= BUDGET[i] && (l.highest ?? l.base) < BUDGET[i + 1]).length), peak = Math.max(1, ...counts);
  const lo = f.bands.length ? Math.min(...f.bands) : -1, hi = f.bands.length ? Math.max(...f.bands) : -1;
  const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, k) => a + k);
  // nothing picked: pick it; outside the range: stretch to it; inside a wider range: narrow to it; the only one: clear
  const tap = (i: number) => patch({ bands: lo < 0 ? [i] : i < lo ? range(i, hi) : i > hi ? range(lo, i) : lo === hi ? [] : [i] });
  const box = (label: string, v: string) => (
    <div className="relative flex-1 rounded-s border border-line-strong px-3 pb-2.5 pt-3 font-semibold">
      <span className="absolute -top-2 left-2 bg-sheet px-1 text-xs font-medium text-muted">{label}</span>{v}
    </div>
  );
  return (
    <div className="grid gap-5">
      <h3 className="font-sans text-base font-semibold">Select your budget <span className="font-normal text-muted">(in rupees)</span></h3>
      <div className="flex items-center gap-2">{box("Min", lo > 0 ? inrShort(BUDGET[lo]) : "₹0")}<span className="text-muted">–</span>{box("Max", hi >= 0 && hi < BUDGET_BARS.length - 1 ? inrShort(BUDGET[hi + 1]) : "No limit")}</div>
      <div className="flex flex-col-reverse">
        {BUDGET_BARS.map((b, i) => {
          const on = i >= lo && i <= hi;
          return (
            <button key={b} type="button" aria-pressed={on} onClick={() => tap(i)} aria-label={`${b}: ${counts[i]} ${counts[i] === 1 ? "property" : "properties"}`} className="grid min-h-11 grid-cols-[5.5rem_1.5rem_1fr] items-center gap-2 text-left text-sm">
              <span className={cn(on ? "font-semibold text-live" : "text-muted")}>{b}</span>
              <span className="relative grid h-full place-items-center">
                <i className={cn("absolute inset-y-0 w-1", on ? "bg-live" : "bg-line", i === 0 && "top-1/2", i === BUDGET_BARS.length - 1 && "bottom-1/2")} />
                <b className={cn("relative size-4 rounded-full border-2", (i === lo || i === hi) ? "size-5 border-live bg-live" : on ? "border-live bg-sheet" : "border-line-strong bg-sheet")} />
              </span>
              <span className="flex items-center gap-1.5 text-xs text-muted"><i className={cn("h-2 rounded-full", on ? "bg-live" : "bg-line-strong")} style={{ width: `${Math.max(4, (counts[i] / peak) * 70)}%` }} />{counts[i]}</span>
            </button>
          );
        })}
      </div>
      <div className="grid gap-2.5">
        <h3 className="font-sans text-base font-semibold">Frequently used budget</h3>
        <div className="flex flex-wrap gap-2">{QUICK_BUDGETS.map(([l, bs]) => {
          const on = f.bands.length === bs.length && bs.every((x) => f.bands.includes(x));
          return <button key={l} type="button" aria-pressed={on} onClick={() => patch({ bands: on ? [] : bs })} className={cn("min-h-10 rounded-full border-[1.5px] px-4 text-sm font-semibold", on ? "border-live bg-live text-on-cta" : "border-line-strong")}>{l}</button>;
        })}</div>
      </div>
    </div>
  );
}
