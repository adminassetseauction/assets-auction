import type { Art, Lot } from "@/lib/types";

// Line drawings stand in for property photos until real photos are uploaded.
const DRAWINGS: Record<Art | "plan" | "map", string> = {
  plan: '<rect x="60" y="50" width="280" height="190"/><path d="M60 140h140M200 50v190M200 150h140M130 140v100M270 50v100"/><path d="M60 100h30M200 190h30" stroke-dasharray="3 3"/>',
  map: '<path d="M0 120c80-30 140 30 220-10s120-30 180-10M0 60h400M120 0v290M280 0v290M0 200h400"/><circle cx="200" cy="130" r="9" fill="currentColor"/>',
  tower: '<rect x="120" y="40" width="110" height="200"/><rect x="230" y="90" width="70" height="150"/><path d="M40 240h320M135 70h80M135 100h80M135 130h80M135 160h80M135 190h80M250 120h40M250 150h40M250 180h40"/><path d="M60 240v-30a14 14 0 0 1 28 0v30M320 240v-24a10 10 0 0 1 20 0v24"/>',
  villa: '<path d="M80 240V140l80-60 80 60v100"/><path d="M240 240V160h80v80"/><path d="M228 150l52-40 52 40"/><rect x="140" y="190" width="40" height="50"/><rect x="100" y="150" width="28" height="28"/><rect x="192" y="150" width="28" height="28"/><rect x="262" y="180" width="36" height="28"/><path d="M30 240h340"/><path d="M40 240c0-30 30-30 30 0M340 240c0-24 24-24 24 0"/>',
  plot: '<path d="M70 70l250-20 40 180-280 10Z" stroke-dasharray="6 6"/><path d="M70 70l10 170"/><circle cx="200" cy="150" r="5"/><path d="M200 150l50-40"/><path d="M330 60l18 4M340 52l2 22"/><path d="M30 262h340"/>',
  shop: '<rect x="70" y="60" width="260" height="180"/><path d="M70 110h260"/><path d="M70 110l20 30h220l20-30"/><rect x="100" y="160" width="90" height="80"/><rect x="210" y="160" width="90" height="60"/><path d="M145 160v80"/><rect x="150" y="76" width="100" height="22"/><path d="M30 240h340"/>',
};

/** The first uploaded photo, or the line drawing when a listing has none. */
export function LotImage({ lot, className = "" }: { lot: Pick<Lot, "art" | "title" | "media">; className?: string }) {
  const cover = lot.media.find((m) => m.type === "photo")?.url;
  // eslint-disable-next-line @next/next/no-img-element
  return cover ? <img src={cover} alt={lot.title} loading="lazy" className={`block object-cover ${className}`} /> : <PropertyArt art={lot.art} label={lot.title} className={className} />;
}

export function PropertyArt({ art, label, className = "" }: { art: Art | "plan" | "map"; label: string; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-s bg-art-bg text-art-fg ${className}`}>
      <svg viewBox="0 0 400 290" fill="none" stroke="currentColor" strokeWidth="1.6" role="img" aria-label={`${label} (illustration)`} className="block size-full"
        dangerouslySetInnerHTML={{ __html: DRAWINGS[art] }} />
    </div>
  );
}
