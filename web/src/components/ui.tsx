import Link from "next/link";
import type { ReactNode } from "react";

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** A price, time or count the translator must leave alone: it could alter the figure, or freeze it when it next changes. */
export const Keep = ({ children }: { children: ReactNode }) => <span translate="no">{children}</span>;

/* ---------- buttons ---------- */
type Variant = "primary" | "secondary" | "quiet" | "go" | "danger";
const VARIANTS: Record<Variant, string> = {
  primary: "border-cta bg-cta text-on-cta hover:bg-cta-hover hover:border-cta-hover",
  secondary: "border-line-strong bg-sheet text-ink hover:border-ink",
  quiet: "border-transparent bg-transparent text-ink-2 hover:bg-paper",
  go: "border-leaf bg-leaf text-on-sem hover:opacity-90",
  danger: "border-brick bg-brick text-on-sem hover:opacity-90",
};
const SIZES = { sm: "min-h-9 px-3 text-xs", md: "min-h-10 px-5 text-sm max-lg:rounded-[8px] lg:min-h-11 lg:px-4", lg: "min-h-12 px-6 text-base max-lg:rounded-[8px] lg:min-h-14" }; // phones: CarWale's 40 px buttons

/** One source for button looks. Use on <button>, <a> and next/link alike. */
export const buttonClass = (v: Variant = "primary", size: keyof typeof SIZES = "md", block = false) =>
  cn("inline-flex items-center justify-center gap-2 rounded-btn border font-semibold leading-none transition-colors disabled:cursor-not-allowed disabled:opacity-60", VARIANTS[v], SIZES[size], block && "w-full");

export function Button({ variant, size, block, className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof SIZES; block?: boolean }) {
  return <button type="button" {...p} className={cn(buttonClass(variant, size, block), className)} />;
}
export function LinkButton({ href, variant, size, block, className, children }: { href: string; variant?: Variant; size?: keyof typeof SIZES; block?: boolean; className?: string; children: ReactNode }) {
  return <Link href={href} className={cn(buttonClass(variant, size, block), "no-underline", className)}>{children}</Link>;
}

/* ---------- layout ---------- */
/** The one page width. Every page body sits in this; nothing sets its own max width. */
export const Container = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn("mx-auto w-full max-w-[1440px] px-4 md:px-8", className)}>{children}</div>
);

/** Title, one-line description, optional action on the right. Same spacing on every screen. */
export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-1 flex flex-wrap items-end justify-between gap-3 lg:mb-6 lg:gap-4">
      <div className="min-w-0">
        <h1 className="text-[20px] lg:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted lg:mt-1.5 lg:text-base">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/** A section of a long page: a divider and a heading, no box. Use Panel only where something needs to stand apart. */
export const Section = ({ children, title, id }: { children: ReactNode; title: string; id?: string }) => (
  <section id={id} className="min-w-0 border-t border-line pt-5 lg:pt-6">
    <h2 className="mb-3 text-[17px] lg:text-lg">{title}</h2>
    {children}
  </section>
);

/** Page body: vertical rhythm of 24 between blocks. */
export const Stack = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn("grid grid-cols-[minmax(0,1fr)] gap-4 lg:gap-6", className)}>{children}</div>;

export const Panel = ({ children, className, title, id }: { children: ReactNode; className?: string; title?: string; id?: string }) => (
  <section id={id} className={cn("min-w-0 rounded-m border border-line bg-sheet p-4 md:p-6", className)}>
    {title && <h2 className="mb-3 text-[17px] lg:text-lg">{title}</h2>}
    {children}
  </section>
);

export function KpiRow({ items }: { items: { value: ReactNode; label: ReactNode }[] }) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:-mx-8 md:px-8 lg:mx-0 lg:flex-wrap lg:px-0 [&::-webkit-scrollbar]:hidden">
      {items.map((k, i) => (
        <div key={i} className="min-w-[112px] shrink-0 rounded-m border border-line bg-sheet px-3 py-2.5 lg:min-w-[140px] lg:flex-1 lg:basis-[140px] lg:px-5 lg:py-4">
          <b className="block font-display text-xl font-medium leading-tight lg:text-2xl">{k.value}</b>
          <span className="whitespace-nowrap text-xs text-muted lg:text-sm">{k.label}</span>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-m border border-line bg-sheet px-4 py-8 text-center lg:py-12">
      <h2 className="text-[17px] lg:text-lg">{title}</h2>
      {children && <p className="mx-auto mt-2 max-w-[48ch] text-sm text-muted lg:text-base">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ---------- status ---------- */
const BADGE = {
  live: "bg-live text-on-live",
  upcoming: "border border-ink-2 text-ink-2",
  ended: "bg-line text-ink-2",
  ok: "bg-leaf-soft text-leaf",
  warn: "bg-warn-bg text-warn-fg",
  bad: "bg-brick-soft text-brick",
} as const;

export function StatusBadge({ kind, children }: { kind: keyof typeof BADGE; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-s px-2 py-0.5 text-xs font-semibold", BADGE[kind])}>
      {kind === "live" && <span className="size-1.5 animate-[pulse-dot_1.6s_infinite] rounded-full bg-on-live" />}
      {children}
    </span>
  );
}
