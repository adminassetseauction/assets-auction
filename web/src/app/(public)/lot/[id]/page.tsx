"use client";
import Link from "next/link";
import { use, useState } from "react";
import { SwipeGallery } from "@/components/gallery";
import { PropertyArt } from "@/components/art";
import { FactTiles, FeatureTiles } from "@/components/feature-tiles";
import { Icon, Logo } from "@/components/icons";
import { TypeName } from "@/components/lang-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { Container, EmptyState, Keep, LinkButton, Section, cn } from "@/components/ui";
import { lotStatus } from "@/lib/auction";
import { useNow } from "@/lib/clock";
import { inr, left, when } from "@/lib/format";
import { usePublicLot } from "@/lib/queries";

const Lock = () => <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-none stroke-current" strokeWidth="2"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>;

/** A public lot, readable without an account. Bidding is shown but locked until the visitor logs in. */
export default function PublicLotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: lot, isError, error } = usePublicLot(Number(id));
  const now = useNow();
  const [cur, setCur] = useState(0), [sec, setSec] = useState("key");
  const login = `/login?next=${encodeURIComponent(`/auctions/${id}`)}`;

  const shell = (body: React.ReactNode) => (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-1 border-b border-line bg-paper/95 px-1.5 backdrop-blur lg:hidden">
        <Link href="/browse" aria-label="Back to auctions" className="grid size-11 place-items-center rounded-full text-ink"><Icon name="back" className="size-6" /></Link>
        <span className="truncate font-semibold">{lot?.title ?? "Auction"}</span>
      </header>
      <header className="sticky top-0 z-20 hidden border-b border-line bg-paper/95 backdrop-blur lg:block">
        <Container className="flex items-center gap-4 py-3">
          <Link href="/" translate="no" className="mr-auto flex items-center gap-2.5 font-display text-lg font-semibold no-underline"><Logo />Assets eAuction</Link>
          <Link href="/#lots" className="hidden text-sm text-muted sm:inline">← All public auctions</Link>
          <ThemeToggle />
          <LinkButton href={login}>Log in to bid</LinkButton>
        </Container>
      </header>
      <Container className="py-8 pb-28 lg:pb-16">{body}</Container>
    </div>
  );

  if (isError) return shell(<EmptyState title="Auction not found" action={<LinkButton href="/#lots" variant="secondary">See public auctions</LinkButton>}>{error instanceof Error ? error.message : "This auction may have closed or been removed."}</EmptyState>);
  if (!lot || !now) return shell(<div className="h-96 animate-pulse rounded-m border border-line bg-sheet" aria-label="Loading auction" />);

  const st = lotStatus({ start: lot.start, end: lot.end, draft: false }, now);
  const top = lot.highest ?? lot.base, next = lot.highest ? lot.highest + lot.step : lot.base;
  const media = lot.media, m = media[Math.min(cur, media.length - 1)];

  const pane = (id: string) => cn(sec !== id && "max-lg:hidden"); // phones show one tab at a time
  const details = (
    <>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className={pane("key")}><Section id="key" title="Key details">
          <dl className="grid grid-cols-2 border-t border-line">
            {([["Type", lot.type], ["Location", [lot.city, lot.state].filter(Boolean).join(", ")], ["Starting price", <Keep key="b">{inr(lot.base)}</Keep>], ["Bid step", <Keep key="s">{inr(lot.step)}</Keep>], ["EMD to bid", <Keep key="e">{inr(lot.emd)}</Keep>], ["Closes", <Keep key="c">{when(lot.end)}</Keep>]] as const).map(([k, v]) => (
              <div key={k} className="min-w-0 border-b border-line py-3 pr-3"><dt className="text-xs text-muted">{k}</dt><dd className="mt-0.5 break-words font-semibold">{v}</dd></div>
            ))}
          </dl>
        </Section></div>
        {(lot.description || Object.keys(lot.facts).length > 0) && <div className={pane("overview")}><Section id="overview" title="Overview">
          <p className="max-w-[68ch] whitespace-pre-line">{lot.description}</p>
          <FactTiles facts={lot.facts} className="mt-4" />
        </Section></div>}
      </div>

      {lot.amenities.length > 0 && <div className={pane("amenities")}><Section id="amenities" title="Amenities"><FeatureTiles items={lot.amenities} /></Section></div>}

      <div className={pane("terms")}><Section id="terms" title="Auction terms">
        <ol className="grid max-w-[68ch] list-decimal gap-1.5 pl-5">
          <li>Bids go up in multiples of <Keep>{inr(lot.step)}</Keep> from the starting price of <Keep>{inr(lot.base)}</Keep>.</li>
          <li>Earnest money (EMD) of <Keep>{inr(lot.emd)}</Keep> must be verified before you can bid. It is refunded if you do not win.</li>
          <li>A bid in the last {lot.extendMin} minutes extends the close by {lot.extendMin} minutes, up to 30 minutes in total.</li>
          <li>The highest bidder at close pays 25% of the price (the EMD counts toward it) within 48 hours, and the balance within 15 days after that.</li>
          <li>Opened <Keep>{when(lot.start)}</Keep>, closes <Keep>{when(lot.end)}</Keep>.</li>
        </ol>
        <p className="mt-3 text-sm text-muted">Full rules, including “as is where is” sale and forfeiture of earnest money, are in the <Link href="/terms#auction-terms" target="_blank">Auction Terms</Link>.</p>
      </Section></div>
      <p className="text-sm text-muted"><Icon name="pin" className="mr-1 inline size-4" />The full address is shown to verified bidders.</p>
    </>
  );
  const tabs = ([["key", "Key details"], ["overview", "Overview", lot.description || Object.keys(lot.facts).length > 0], ["amenities", "Amenities", lot.amenities.length > 0], ["terms", "Auction terms"]] as const).filter((t) => t[2] !== false);
  const urgent = st === "live" && lot.end - now < 3_600_000;

  return shell(<>
    {/* phones and tablets: swipe gallery, price block, section tabs that stay on screen, a bid bar at the bottom */}
    <div className="-mx-4 -mt-8 grid grid-cols-[minmax(0,1fr)] md:-mx-8 lg:hidden">
      <SwipeGallery lot={lot} />
      <div className="grid gap-1 px-4 pt-4 md:px-8">
        <span key={`${st}|${lot.participants}`} className={cn("text-sm font-semibold", st === "live" ? "text-live" : "text-muted")}>{st === "live" ? "Live now" : st === "upcoming" ? "Opens soon" : "Closed"} · {lot.participants ? `${lot.participants} ${lot.participants === 1 ? "bidder" : "bidders"}` : "No bids yet"}</span>
        <h1 className="text-[20px] leading-tight">{lot.title}</h1>
        <p className="text-sm text-muted">{[lot.type, lot.facts.Area ?? lot.facts["Carpet area"] ?? lot.facts["Plot area"], lot.facts.Configuration, [lot.city, lot.state].filter(Boolean).join(", ")].filter(Boolean).join(" | ")}</p>
        <div className="mt-3 flex items-end justify-between gap-3">
          <div><span key={+!!lot.highest} className="block text-xs text-muted">{lot.highest ? "Highest bid" : "Starting price"}</span><b translate="no" className="font-display text-[26px] font-normal tabular-nums">{inr(top)}</b></div>
          <div className="text-right"><span key={st} className="block text-xs text-muted">{st === "upcoming" ? "Opens in" : "Closes in"}</span><b translate="no" className={cn("tabular-nums", urgent && "text-brick")}>{st === "ended" ? "Closed" : left((st === "upcoming" ? lot.start : lot.end) - now)}</b></div>
        </div>
        <p className="mt-3 flex gap-2 rounded-m bg-leaf-soft p-3 text-sm"><Lock /><span>Only verified bidders can bid; the next bid is at least <Keep>{inr(next)}</Keep>. Not verified yet? <Link href="/get-verified" className="font-semibold">Get verified</Link>.</span></p>
      </div>
      <div role="tablist" aria-label="About this auction" className="sticky top-14 z-10 mt-4 flex gap-6 overflow-x-auto border-b border-line bg-paper px-4 [scrollbar-width:none] md:px-8 [&::-webkit-scrollbar]:hidden">
        {tabs.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={sec === id} aria-controls={id} onClick={() => setSec(id)} className={cn("flex min-h-11 shrink-0 items-center whitespace-nowrap text-sm", sec === id ? "font-semibold text-ink shadow-[inset_0_-3px_var(--live)]" : "text-muted")}>{label}</button>)}
      </div>
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-line bg-sheet px-4 pb-[calc(.75rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-4px_12px_var(--shadow)] md:px-8">
        <div className="min-w-0"><span key={+!!lot.highest} className="block text-xs text-muted">{lot.highest ? "Highest bid" : "Starting price"}</span><b translate="no" className="tabular-nums">{inr(top)}</b></div>
        <LinkButton href={login} className="ml-auto flex-1"><Lock />Log in to bid</LinkButton>
      </div>
    </div>

    <div className="hidden gap-6 lg:grid">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted"><TypeName t={lot.type} /> · {[lot.city, lot.state].filter(Boolean).join(", ")}</p>
        <h1 className="mt-1 text-3xl lg:text-4xl">{lot.title}</h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
        <div className="grid min-w-0 gap-2">
          {m ? (m.type === "photo"
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={m.url} alt={`${lot.title}, photo ${cur + 1} of ${media.length}`} className="aspect-[4/3] w-full rounded-s object-cover" />
            : <video key={m.url} src={m.url} controls playsInline preload="metadata" aria-label={`${lot.title}, video`} className="aspect-[4/3] w-full rounded-s bg-ink" />)
            : <PropertyArt art={lot.art} label={lot.title} className="aspect-[4/3] w-full" />}
          {media.length > 1 && <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">{media.map((x, i) => (
            <button key={x.url} type="button" aria-label={x.type === "video" ? "Video" : `Photo ${i + 1}`} aria-current={cur === i} onClick={() => setCur(i)} className={cn("overflow-hidden rounded-s border-2 p-0", cur === i ? "border-ink" : "border-transparent")}>
              {x.type === "photo"
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={x.url} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
                : <span className="grid aspect-[4/3] place-items-center bg-ink text-on-ink">▶</span>}
            </button>))}</div>}
        </div>

        <aside aria-label="Bidding" className="grid gap-4 rounded-m border border-line bg-sheet p-5 lg:sticky lg:top-24">
          <div className="flex items-center justify-between gap-3">
            <span key={st} className="text-sm font-semibold uppercase tracking-wider text-live">{st === "live" ? "Live now" : st === "upcoming" ? "Opens soon" : "Closed"}</span>
            <span key={lot.participants} className="tabular-nums text-sm text-muted">{lot.participants ? `${lot.participants} ${lot.participants === 1 ? "bidder" : "bidders"}` : "No bids yet"}</span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><span key={+!!lot.highest} className="block text-xs text-muted">{lot.highest ? "Highest bid" : "Starting price"}</span><b translate="no" className="font-display text-3xl font-normal tabular-nums">{inr(top)}</b></div>
            <div><span key={st} className="block text-xs text-muted">{st === "upcoming" ? "Opens in" : "Closes in"}</span><b translate="no" className="font-display text-3xl font-normal tabular-nums">{st === "ended" ? "Closed" : left((st === "upcoming" ? lot.start : lot.end) - now)}</b></div>
          </div>
          <div className="grid gap-2" aria-disabled="true">
            <label htmlFor="locked-bid" className="text-sm font-medium text-muted">Your bid (min <Keep>{inr(next)}</Keep>)</label>
            <input id="locked-bid" disabled value="" placeholder={inr(next)} className="min-h-11 w-full cursor-not-allowed rounded-s border border-line bg-paper px-3 opacity-60" />
            <button type="button" disabled className="inline-flex min-h-11 cursor-not-allowed items-center justify-center gap-2 rounded-s bg-line px-4 font-semibold text-muted"><Lock />Place bid</button>
          </div>
          <div className="rounded-s border border-dashed border-line-strong p-3 text-sm text-ink-2">
            <b className="flex items-center gap-1.5"><Lock />Bidding is locked</b>
            <p className="mt-1 text-muted">Only verified bidders can bid. Log in to pay the earnest money and bid. Not verified yet? <Link href="/get-verified">Get verified</Link>.</p>
            <LinkButton href={login} block className="mt-3">Log in to bid</LinkButton>
          </div>
        </aside>
      </div>

    </div>
    <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:[&_section]:scroll-mt-24">{details}</div>
  </>);
}
