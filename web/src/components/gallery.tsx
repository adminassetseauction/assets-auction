"use client";
import { useRef, useState } from "react";
import type { LotSummary } from "@/lib/types";
import { PropertyArt } from "./art";
import { Modal } from "./modal";
import { cn } from "./ui";

/** Phones: photos edge to edge to swipe through, a count, thumbnails below, and every photo in one full-screen list. */
export function SwipeGallery({ lot }: { lot: Pick<LotSummary, "title" | "media" | "art"> }) {
  const media = lot.media;
  const [slide, setSlide] = useState(0), [all, setAll] = useState(false);
  const swipe = useRef<HTMLDivElement>(null);
  const go = (i: number) => swipe.current?.scrollTo({ left: i * swipe.current.clientWidth, behavior: "smooth" });
  return (
    <>
      <div className="relative">
        <div ref={swipe} aria-label="Photos, swipe for more" tabIndex={0} onScroll={(e) => setSlide(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {media.length ? media.map((x, i) => (
            <div key={x.url} className="w-full shrink-0 snap-center">
              {x.type === "photo"
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={x.url} alt={`${lot.title}, photo ${i + 1} of ${media.length}`} loading={i ? "lazy" : "eager"} className="aspect-[4/3] w-full object-cover" />
                : <video src={x.url} controls playsInline preload="metadata" aria-label={`${lot.title}, video`} className="aspect-[4/3] w-full bg-ink" />}
            </div>
          )) : <PropertyArt art={lot.art} label={lot.title} className="aspect-[4/3] w-full !rounded-none" />}
        </div>
        {media.length > 1 && <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-2.5 py-0.5 text-xs tabular-nums text-white">{slide + 1}/{media.length}</span>}
        {media.length > 0 && <button type="button" onClick={() => setAll(true)} className="absolute bottom-3 right-3 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white">{media.length} {media.length === 1 ? "photo" : "photos"}</button>}
      </div>
      {media.length > 1 && <div className="flex gap-2 overflow-x-auto px-4 pt-2 [scrollbar-width:none] md:px-8 [&::-webkit-scrollbar]:hidden">{media.map((x, i) => (
        <button key={x.url} type="button" aria-label={x.type === "video" ? "Video" : `Photo ${i + 1}`} aria-current={slide === i} onClick={() => go(i)} className={cn("w-20 shrink-0 overflow-hidden rounded-s border-2 p-0", slide === i ? "border-live" : "border-transparent opacity-70")}>
          {x.type === "photo"
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={x.url} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
            : <span className="grid aspect-[4/3] place-items-center bg-ink text-on-ink">▶</span>}
        </button>))}</div>}
      <Modal open={all} onClose={() => setAll(false)} title={`${media.length} ${media.length === 1 ? "photo" : "photos"}`} place="full">
        <div className="grid flex-1 content-start gap-3 overflow-y-auto p-3">{media.map((x, i) => x.type === "photo"
          // eslint-disable-next-line @next/next/no-img-element
          ? <img key={x.url} src={x.url} alt={`${lot.title}, photo ${i + 1} of ${media.length}`} loading="lazy" className="w-full rounded-s" />
          : <video key={x.url} src={x.url} controls playsInline preload="metadata" aria-label={`${lot.title}, video`} className="w-full rounded-s bg-ink" />)}</div>
      </Modal>
    </>
  );
}
