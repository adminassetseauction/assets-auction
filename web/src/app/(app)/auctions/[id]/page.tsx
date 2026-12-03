"use client";
import Link from "next/link";
import { use, useState } from "react";
import { BidPanel } from "@/components/bidding";
import { CalendarButton, CostPlanner, WatchButton } from "@/components/engage";
import { Modal } from "@/components/modal";
import { PropertyArt } from "@/components/art";
import { SwipeGallery } from "@/components/gallery";
import { FactTiles, FeatureTiles } from "@/components/feature-tiles";
import { Icon } from "@/components/icons";
import { AccessBadge, DemoBadge, LotStatusBadge } from "@/components/lots";
import { BidTimeline } from "@/components/timeline";
import { Button, EmptyState, LinkButton, Section } from "@/components/ui";
import { lotStatus } from "@/lib/auction";
import { useNow } from "@/lib/clock";
import { inr, when } from "@/lib/format";
import { useLotStream, useMe } from "@/lib/queries";
import { cn } from "@/components/ui";

const SHOW_PLANNER = false;
const VIEWS = ["Exterior", "Floor plan", "Site map"] as const;

export default function LotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: me } = useMe();
  const { lot, offset, state, updatedAt, refresh } = useLotStream(Number(id));
  const now = useNow(offset);
  const [view, setView] = useState(0), [full, setFull] = useState(false), [sec, setSec] = useState("key");

  if (state === "missing") return <EmptyState title="Auction not found" action={<LinkButton href="/" variant="secondary">Back to auctions</LinkButton>}>This auction may have been removed.</EmptyState>;
  if (!lot || !me || now === 0) return <div className="h-96 animate-pulse rounded-m border border-line bg-sheet" aria-label="Loading auction" />;

  const art = view === 0 ? lot.art : view === 1 ? "plan" : "map";
  const media = lot.media, cur = Math.min(view, media.length - 1);
  const facts = !!lot.description || Object.keys(lot.facts).length > 0;
  const tabs = ([["key", "Key details", me.role !== "admin"], ["overview", "Overview", facts], ["amenities", "Amenities", lot.amenities.length > 0], ["terms", "Auction terms", true]] as const).filter((t) => t[2]);
  const shown = tabs.some(([k]) => k === sec) ? sec : tabs[0][0];
  const pane = (id: string) => cn(shown !== id && "max-lg:hidden"); // phones show one section at a time

  return (
    <div className="grid gap-4 lg:gap-6">
      <div className="-mx-4 -mt-4 md:-mx-8 lg:hidden"><SwipeGallery lot={lot} /></div>
      <nav aria-label="Breadcrumb" className="text-sm text-muted max-lg:hidden"><Link href="/" className="text-muted">Auctions</Link>{[lot.city, lot.locality].filter(Boolean).map((x) => ` / ${x}`).join("")}</nav>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><LotStatusBadge lot={lot} now={now} /><DemoBadge lot={lot} /><AccessBadge lot={lot} /></div>
          <h1 className="mt-2 text-[20px] lg:text-3xl">{lot.title}</h1>
          <p className="mt-1 flex items-center gap-1.5 text-muted"><Icon name="pin" className="size-4" />{[lot.city, lot.state].filter(Boolean).join(", ")}{lot.mapUrl && <a href={lot.mapUrl} target="_blank" rel="noopener noreferrer" className="ml-2 font-medium">View on map<span className="sr-only"> (opens in a new tab)</span></a>}</p>
        </div>
        {me.role === "bidder" && <div className="flex flex-wrap gap-2"><WatchButton lot={lot} /><CalendarButton lot={lot} now={now} /></div>}
      </div>

      <BidTimeline variant="band" lot={lot} now={now} />

      <BidPanel lot={lot} now={now} me={me} updatedAt={updatedAt} onRefresh={refresh} />

      <div className="grid gap-6 lg:items-start">
        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
          {media.length > 0 ? (
            <div className="grid min-w-0 gap-2 max-lg:hidden lg:sticky lg:top-24">
              {media[cur].type === "photo"
                ? <button type="button" onClick={() => setFull(true)} aria-label="View photo full screen" className="relative cursor-zoom-in rounded-s p-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={media[cur].url} alt={`${lot.title}, photo ${cur + 1} of ${media.length}`} className="aspect-[4/3] w-full rounded-s object-cover" />
                    <span className="absolute bottom-2 right-2 rounded-full bg-[rgba(8,12,24,.65)] px-2.5 py-1 text-xs font-medium text-white">{cur + 1} / {media.length} · Full screen</span>
                  </button>
                : <video key={media[cur].url} src={media[cur].url} controls playsInline preload="metadata" aria-label={`${lot.title}, video`} className="aspect-[4/3] w-full rounded-s bg-ink" />}
              {media.length > 1 && <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">{media.map((m, i) => (
                <button key={m.url} type="button" aria-label={m.type === "video" ? "Video" : `Photo ${i + 1}`} aria-current={cur === i} onClick={() => setView(i)} className={cn("relative overflow-hidden rounded-s border-2 p-0", cur === i ? "border-ink" : "border-transparent")}>
                  {m.type === "photo"
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={m.url} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
                    : <><video src={`${m.url}#t=0.1`} preload="metadata" muted playsInline className="aspect-[4/3] w-full bg-ink object-cover" /><span aria-hidden className="absolute inset-0 grid place-items-center text-xl text-paper drop-shadow">▶</span></>}
                </button>))}</div>}
            </div>
          ) : (
          <div className="grid grid-cols-[3fr_1fr] gap-2 max-lg:hidden lg:sticky lg:top-24">
            <PropertyArt art={art} label={`${lot.title}, ${VIEWS[view]}`} className="row-span-3 aspect-[4/3]" />
            {VIEWS.map((v, i) => (
              <button key={v} type="button" aria-label={v} aria-current={view === i} onClick={() => setView(i)}
                className={cn("overflow-hidden rounded-s border-2 p-0", view === i ? "border-ink" : "border-transparent")}>
                <PropertyArt art={i === 0 ? lot.art : i === 1 ? "plan" : "map"} label={v} className="aspect-[4/3] !rounded-none" />
              </button>
            ))}
          </div>
          )}

          <div className="grid min-w-0 gap-6">
          <div role="tablist" aria-label="About this auction" className="sticky top-14 z-10 -mx-4 -mb-2 flex gap-6 overflow-x-auto border-b border-line bg-paper px-4 [scrollbar-width:none] md:-mx-8 md:px-8 lg:hidden [&::-webkit-scrollbar]:hidden">
            {tabs.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={shown === id} onClick={() => setSec(id)} className={cn("flex h-[39px] shrink-0 items-center whitespace-nowrap text-[13px]", shown === id ? "font-semibold text-ink shadow-[inset_0_-3px_var(--live)]" : "text-muted")}>{label}</button>)}
          </div>
          {me.role !== "admin" && (
            <div className={pane("key")}><Section title="Key details">
              <dl className="grid grid-cols-2 border-t border-line">
                {([["Type", lot.type], ["Location", [lot.city, lot.state].filter(Boolean).join(", ")], ["Starting price", inr(lot.base)], ["Bid step", inr(lot.step)], ["EMD to bid", inr(lot.emd)], ["Closes", when(lot.end)]] as const).map(([k, v]) => (
                  <div key={k} className="min-w-0 border-b border-line py-3 pr-3"><dt className="text-xs text-muted">{k}</dt><dd className="mt-0.5 break-words font-semibold">{v}</dd></div>
                ))}
              </dl>
            </Section></div>
          )}

          {/* Hidden for now; set SHOW_PLANNER to true to bring it back. */}
          {SHOW_PLANNER && me.role === "bidder" && lotStatus(lot, now) !== "ended" && <CostPlanner lot={lot} />}

          {facts && <div className={pane("overview")}><Section title="Overview">
            <p className="max-w-[68ch] whitespace-pre-line">{lot.description}</p>
            <FactTiles facts={lot.facts} className="mt-4" />
          </Section></div>}

          {lot.amenities.length > 0 && (
            <div className={pane("amenities")}><Section title="Amenities">
              <FeatureTiles items={lot.amenities} />
            </Section></div>
          )}

          <div className={pane("terms")}>{lot.draft ? <Section title="Auction terms"><p className="text-muted">Draft: the price, times and bidders are not set yet. Use “Set up bidding” on the listings page to start the auction.</p></Section> : <Section title="Auction terms">
            <ol className="grid max-w-[68ch] list-decimal gap-1.5 pl-5">
              <li>Bids go up in multiples of {inr(lot.step)} from the starting price of {inr(lot.base)}.</li>
              <li>Earnest money (EMD) of {inr(lot.emd)} must be verified before you can bid. It is refunded if you do not win.</li>
              <li>A bid in the last {lot.extendMin} minutes extends the close by {lot.extendMin} minutes, up to 30 minutes in total.</li>
              <li>The highest bidder at close pays 25% of the price (the EMD counts toward it) within 48 hours, and the balance within 15 days after that.</li>
              <li>Opened {when(lot.start)}, closes {when(lot.end)}.</li>
            </ol>
          </Section>}</div>
          </div>
        </div>
      </div>

      <Modal open={full} onClose={() => setFull(false)} title={`${lot.title}: photo ${cur + 1} of ${media.length}`} wide>
        {media[cur]?.type === "photo" && (
          <div className="grid gap-3" onKeyDown={(e) => { if (e.key === "ArrowRight") setView((cur + 1) % media.length); if (e.key === "ArrowLeft") setView((cur - 1 + media.length) % media.length); }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={media[cur].url} alt={`${lot.title}, photo ${cur + 1} of ${media.length}`} className="max-h-[75vh] w-full rounded-s object-contain" />
            {media.length > 1 && <div className="flex justify-between gap-2">
              <Button variant="secondary" onClick={() => setView((cur - 1 + media.length) % media.length)}>Previous</Button>
              <Button variant="secondary" onClick={() => setView((cur + 1) % media.length)}>Next</Button>
            </div>}
          </div>
        )}
      </Modal>
    </div>
  );
}
