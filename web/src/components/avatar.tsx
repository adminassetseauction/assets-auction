/** The person's photo, or their initials when they have not added one. Decorative: the name is always next to it. */
export function Avatar({ name, src, className = "size-9 text-xs" }: { name: string; src?: string; className?: string }) {
  const initials = name.split(" ").map((w) => w[0]).join("").slice(0, 2);
  // eslint-disable-next-line @next/next/no-img-element -- a small data URL, so there is nothing for next/image to optimise
  if (src) return <img src={src} alt="" aria-hidden="true" className={`${className} shrink-0 rounded-full object-cover`} />;
  return <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full bg-ink font-semibold text-on-ink ${className}`}>{initials}</span>;
}
