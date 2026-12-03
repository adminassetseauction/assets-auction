"use client";
import { useState } from "react";
import { cn } from "./ui";

/**
 * Slices a list into pages. `resetKey` is anything that should send the reader back to page 1 (a search term,
 * a filter, a tab): when it changes the page resets. If the list shrinks, the page is clamped to the last one.
 */
export function usePaged<T>(rows: T[], size: number, resetKey = "") {
  const [page, setPage] = useState(1);
  const [key, setKey] = useState(resetKey);
  if (key !== resetKey) { setKey(resetKey); setPage(1); }
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(page, pages);
  return { rows: rows.slice((current - 1) * size, current * size), page: current, pages, total: rows.length, size, setPage };
}

/** 1 2 3 … 9 10, never more than seven slots. */
function slots(page: number, pages: number): (number | "gap")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const out: (number | "gap")[] = [1];
  const from = Math.max(2, Math.min(page - 1, pages - 4)), to = Math.min(pages - 1, from + 2);
  if (from > 2) out.push("gap");
  for (let i = from; i <= to; i++) out.push(i);
  if (to < pages - 1) out.push("gap");
  out.push(pages);
  return out;
}

const btn = "inline-grid min-h-11 min-w-11 place-items-center rounded-s border px-3 text-sm font-medium";

/** Page controls under a list. Renders nothing when everything fits on one page. */
export function Pagination({ page, pages, total, size, onPage, noun = "results" }: { page: number; pages: number; total: number; size: number; onPage: (p: number) => void; noun?: string }) {
  if (pages <= 1) return null;
  const from = (page - 1) * size + 1, to = Math.min(total, page * size);
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 pt-4">
      <p className="text-sm text-muted" aria-live="polite">Showing {from} to {to} of {total} {noun}</p>
      <div className="flex items-center gap-1.5">
        <button type="button" disabled={page === 1} onClick={() => onPage(page - 1)} className={cn(btn, "border-line-strong bg-sheet text-ink hover:enabled:border-ink disabled:opacity-50")}>Previous</button>
        <span className="px-2 text-sm sm:hidden">Page {page} of {pages}</span>
        <div className="hidden items-center gap-1.5 sm:flex">
          {slots(page, pages).map((s, i) => s === "gap"
            ? <span key={`g${i}`} aria-hidden="true" className="px-1 text-muted">…</span>
            : <button key={s} type="button" aria-label={`Page ${s}`} aria-current={s === page ? "page" : undefined} onClick={() => onPage(s)}
                className={cn(btn, s === page ? "border-ink bg-ink text-on-ink" : "border-line-strong bg-sheet text-ink hover:border-ink")}>{s}</button>)}
        </div>
        <button type="button" disabled={page === pages} onClick={() => onPage(page + 1)} className={cn(btn, "border-line-strong bg-sheet text-ink hover:enabled:border-ink disabled:opacity-50")}>Next</button>
      </div>
    </nav>
  );
}
