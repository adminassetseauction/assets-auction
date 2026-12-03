"use client";
import { useBidTag } from "@/components/bidder-mobile";
import { LotCard, LotCardSkeleton } from "@/components/lots";
import { MobileCard } from "@/components/mobile";
import { EmptyState, LinkButton, PageHeader, Stack } from "@/components/ui";
import { lotStatus } from "@/lib/auction";
import { useNow } from "@/lib/clock";
import { useLots, useMe } from "@/lib/queries";
import type { User } from "@/lib/types";

/** The auctions a bidder follows (the heart on an auction page), open ones first, closing soonest at the top. */
export default function WatchlistPage() {
  const { data: me } = useMe();
  const { data: lots } = useLots();
  const now = useNow();
  if (!lots || !me || now === 0) return <Stack><PageHeader title="Watchlist" /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"><LotCardSkeleton /><LotCardSkeleton /></div></Stack>;
  const ended = (l: (typeof lots)[number]) => lotStatus(l, now) === "ended";
  const list = lots.filter((l) => l.watching).sort((a, b) => +ended(a) - +ended(b) || a.end - b.end);
  return (
    <Stack>
      <PageHeader title="Watchlist" description="Auctions you follow. Tap Watch on any auction to add it." />
      {list.length ? <>
        <div className="grid gap-3 lg:hidden"><Cards me={me} now={now} list={list} /></div>
        <div className="hidden gap-4 lg:grid lg:grid-cols-2 xl:grid-cols-3">{list.map((l) => <LotCard key={l.id} lot={l} now={now} meId={me.id} />)}</div>
      </> : <EmptyState title="Nothing watched yet" action={<LinkButton href="/">Browse auctions</LinkButton>}>Open an auction and tap Watch to follow it here.</EmptyState>}
    </Stack>
  );
}

function Cards({ me, now, list }: { me: User; now: number; list: NonNullable<ReturnType<typeof useLots>["data"]> }) {
  const tag = useBidTag(me, now);
  return list.map((l) => <MobileCard key={l.id} lot={l} now={now} wide tag={tag(l)} />);
}
