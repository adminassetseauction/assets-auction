"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { LotImage } from "@/components/art";
import { FilterSelect } from "@/components/filters";
import { inputClass } from "@/components/forms";
import { Icon } from "@/components/icons";
import { AdminQueue } from "@/components/admin-queue";
import { BidderStrip } from "@/components/bidder-strip";
import { BidderHome } from "@/components/bidder-mobile";
import { SavedSearches } from "@/components/engage";
import { LotCard, LotCardSkeleton, LotStatusBadge, SoonSection, priceLine } from "@/components/lots";
import { Pagination, usePaged } from "@/components/pagination";
import { BidTimeline } from "@/components/timeline";
import { Button, EmptyState, PageHeader, Stack, cn, buttonClass } from "@/components/ui";
import { BANDS, inBand, lotStatus } from "@/lib/auction";
import { useNow } from "@/lib/clock";
import { left } from "@/lib/format";
import { useLots, useMe } from "@/lib/queries";
import { PROPERTY_TYPES, type LotStatus } from "@/lib/types";

const TABS: { key: LotStatus; label: string }[] = [{ key: "live", label: "Live" }, { key: "upcoming", label: "Upcoming" }, { key: "ended", label: "Closed" }];
// Quick filters, like a property portal's chips. Price is the current bid, or the starting price before any bid.
const CHIPS = {
  today: "Closing today",
  watching: "Watching",
  ...BANDS,
} as const;
type Chip = keyof typeof CHIPS;

const SORTS = {
  end: "Closing soonest",
  low: "Price: low to high",
  high: "Price: high to low",
  hot: "Most bidders",
} as const;

export default function AuctionsPage() {
  const { data: me } = useMe();
  const { data: lots, isError, refetch } = useLots();
  const now = useNow();
  const [tab, setTab] = useState<LotStatus>("live");
  const [q, setQ] = useState(""), [city, setCity] = useState(""), [type, setType] = useState(""), [sort, setSort] = useState<keyof typeof SORTS>("end");
  const [chip, setChip] = useState<Chip | "">(""), [access, setAccess] = useState("");

  const cities = useMemo(() => [...new Set((lots ?? []).map((l) => l.city))].sort(), [lots]);
  const filtered = useMemo(() => (lots ?? []).filter((l) =>
    (!q || `${l.title} ${l.locality} ${l.city}`.toLowerCase().includes(q.toLowerCase())) && (!city || l.city === city) && (!type || l.type === type) && (!access || l.visibility === access) && chipOk(chip, l, now)), [lots, q, city, type, access, chip, now]);
  const by = (s: LotStatus) => filtered.filter((l) => lotStatus(l, now) === s);
  const price = (l: (typeof filtered)[number]) => l.highest ?? l.base;
  const list = by(tab).sort(sort === "end" ? (a, b) => a.end - b.end : sort === "low" ? (a, b) => price(a) - price(b) : sort === "high" ? (a, b) => price(b) - price(a) : (a, b) => b.participants - a.participants);
  const pg = usePaged(list, 6, `${tab}|${q}|${city}|${type}|${access}|${sort}|${chip}`);
  const feature = (lots ?? []).filter((l) => lotStatus(l, now) === "live").sort((a, b) => a.end - b.end)[0];

  const phone = me?.role !== "admin"; // bidders get their own phone layout (a skeleton until we know who it is); the admin keeps this one
  return (
    <>
    {phone && <div className="lg:hidden">{me && lots && now > 0 ? <BidderHome me={me} lots={lots} now={now} /> : isError
      ? <EmptyState title="Auctions did not load" action={<Button variant="secondary" onClick={() => refetch()}>Try again</Button>}>Check your connection and try again.</EmptyState>
      : <div className="h-96 animate-pulse rounded-m border border-line bg-sheet" aria-label="Loading auctions" />}<div className="mt-6"><SoonSection /></div></div>}
    <Stack className={phone ? "max-lg:hidden" : undefined}>
      <PageHeader title="Properties up for auction" description="Verified listings. Bid live, in fixed steps, with every bid on record." />

      {me?.role === "admin" && lots && now > 0 && <AdminQueue lots={lots} now={now} />}
      {me?.role === "bidder" && lots && now > 0 && <BidderStrip me={me} lots={lots} now={now} />}

      {feature && now > 0 && (
        <section aria-label="Closing soonest" className="hidden gap-6 rounded-m border border-line bg-sheet p-4 md:p-6 lg:grid lg:grid-cols-[1.1fr_1fr] lg:items-center">
          <div className="min-w-0">
            <LotStatusBadge lot={feature} now={now} />
            <h2 className="mt-3 text-2xl lg:text-3xl">{feature.title}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-muted"><Icon name="pin" className="size-4" />{[feature.city, feature.state].filter(Boolean).join(", ")}</p>
            <div className="my-5 flex flex-wrap gap-8">
              <div><span className="block text-sm text-muted">{feature.highest ? "Current bid" : "Starting price"}</span><b className="font-display text-3xl font-medium">{priceLine(feature)}</b></div>
              <div><span className="block text-sm text-muted">Closes in</span><b className="font-display text-3xl font-medium">{left(feature.end - now)}</b></div>
            </div>
            <BidTimeline lot={feature} now={now} />
            <Link href={`/auctions/${feature.id}`} className={cn(buttonClass("primary"), "mt-5 no-underline")}>{me?.role === "bidder" ? "View and bid" : "View auction"}</Link>
          </div>
          <LotImage lot={feature} className="aspect-[4/3] w-full rounded-s" />
        </section>
      )}

      <div role="search" className="grid gap-3 md:grid-cols-[2fr_3fr]">
        <div className="relative">
          <label htmlFor="q" className="sr-only">Search</label>
          <span className="pointer-events-none absolute left-3 top-3 text-muted"><Icon name="search" /></span>
          <input id="q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by area, project or city" className={cn(inputClass, "pl-10")} />
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3">
          <FilterSelect className="min-w-0" label="City" value={city} onChange={setCity} options={[["", "All cities"], ...cities.map((c) => [c, c] as const)]} />
          <FilterSelect className="min-w-0" label="Property type" value={type} onChange={setType} options={[["", "All types"], ...PROPERTY_TYPES.map((t) => [t, t] as const)]} />
          <FilterSelect className="col-span-2 min-w-0 md:col-span-1" label="Access" value={access} onChange={setAccess} options={[["", "All access"], ["public", "Public"], ["private", me?.role === "admin" ? "Private" : "By invitation"]]} />
        </div>
      </div>

      <div role="group" aria-label="Quick filters" className="-mx-4 -mt-1 flex gap-2 overflow-x-auto px-4 md:-mx-8 md:px-8 lg:mx-0 lg:-mt-2 lg:flex-wrap lg:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {(Object.entries(CHIPS) as [Chip, string][]).filter(([k]) => k !== "watching" || me?.role === "bidder").map(([k, label]) => (
          <button key={k} type="button" aria-pressed={chip === k} onClick={() => setChip(chip === k ? "" : k)}
            className={cn("inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm", chip === k ? "border-live bg-live text-on-ink" : "border-line bg-paper text-ink-2 hover:border-line-strong")}>
            {k === "watching" && <Icon name="heart" className="size-3.5" />}{k === "today" && <Icon name="clock" className="size-3.5" />}{label}
          </button>
        ))}
      </div>

      {me?.role === "bidder" && <SavedSearches current={{ q: q.trim(), city, type, band: chip in BANDS ? chip : "" }} />}

      <div id="auctions" className="flex scroll-mt-24 flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Auction status" className="flex gap-2">
          {TABS.map((t) => (
            <button key={t.key} type="button" aria-pressed={tab === t.key} onClick={() => setTab(t.key)}
              className={cn("inline-flex min-h-9 items-center whitespace-nowrap rounded-full border px-3.5 text-sm font-medium lg:min-h-11 lg:px-4", tab === t.key ? "border-ink bg-ink text-on-ink" : "border-line-strong bg-sheet text-ink-2 hover:border-ink")}>
              {t.label} ({by(t.key).length})
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted" aria-live="polite">{list.length} {list.length === 1 ? "property" : "properties"}</span>
          <FilterSelect className="lg:w-48" label="Sort" value={sort} onChange={(v) => setSort(v as keyof typeof SORTS)} options={Object.entries(SORTS)} />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:gap-4 xl:grid-cols-3 [&>:not(article)]:col-span-full">
        {isError ? (
          <EmptyState title="Auctions did not load" action={<Button variant="secondary" onClick={() => refetch()}>Try again</Button>}>Check your connection and try again.</EmptyState>
        ) : !lots ? (
          <><LotCardSkeleton /><LotCardSkeleton /></>
        ) : list.length ? (
          pg.rows.map((l) => <LotCard key={l.id} lot={l} now={now} meId={me?.id} />)
        ) : chip === "watching" && !(lots ?? []).some((l) => l.watching) ? (
          <EmptyState title="Nothing watched yet" action={<Button variant="secondary" onClick={() => setChip("")}>Browse all auctions</Button>}>Tap the heart on any property to follow it.</EmptyState>
        ) : (
          <EmptyState title="Nothing matches">Clear a filter or switch tabs to see more auctions.</EmptyState>
        )}
      </div>
      <Pagination page={pg.page} pages={pg.pages} total={pg.total} size={pg.size} onPage={pg.setPage} noun="properties" />
      {!q && !chip && access !== "private" && <SoonSection city={city} type={type} />}
    </Stack>
    </>
  );
}

function chipOk(chip: Chip | "", l: { highest: number | null; base: number; end: number; watching: boolean }, now: number) {
  const p = l.highest ?? l.base, midnight = new Date(now).setHours(24, 0, 0, 0);
  if (chip === "today") return l.end > now && l.end <= midnight;
  if (chip === "watching") return l.watching;
  return inBand(chip, p);
}
