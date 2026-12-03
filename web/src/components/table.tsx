"use client";
import type { ReactNode } from "react";
import { Pagination, usePaged } from "./pagination";
import { cn } from "./ui";

export interface Col<T> { header: string; cell: (r: T) => ReactNode; align?: "right"; className?: string }

/**
 * The one table: header row, 12 x 16 cell padding, numbers right-aligned, scrolls inside its own box. On phones each row is a card:
 * the first column is its heading, the other named columns are label and value pairs, and unnamed columns (actions) sit at the foot.
 * Pass `pageSize` to page it; `resetKey` (a search term, a filter) sends the reader back to page 1 when it changes.
 */
export function DataTable<T>({ cols, rows, rowKey, empty, caption, pageSize, resetKey, noun }: { cols: Col<T>[]; rows: T[]; rowKey: (r: T) => string | number; empty?: ReactNode; caption: string; pageSize?: number; resetKey?: string; noun?: string }) {
  const pg = usePaged(rows, pageSize ?? Number.MAX_SAFE_INTEGER, resetKey);
  return (
    <div>
      <ul aria-label={caption} className="grid gap-2.5 lg:hidden">
        {pg.rows.map((r) => {
          const [head, ...rest] = cols, named = rest.filter((c) => c.header), acts = rest.filter((c) => !c.header);
          return (
            <li key={rowKey(r)} className="grid gap-2.5 rounded-m border border-line bg-sheet p-3.5 text-sm">
              <div className="min-w-0">{head.cell(r)}</div>
              {named.length > 0 && <dl className="grid grid-cols-2 gap-x-3 gap-y-2">{named.map((c) => (
                <div key={c.header} className="min-w-0"><dt className="text-xs text-muted">{c.header}</dt><dd className="mt-0.5 break-words tabular-nums">{c.cell(r)}</dd></div>
              ))}</dl>}
              {acts.map((c, i) => <div key={i} className="border-t border-line pt-2.5 [&>div]:justify-start">{c.cell(r)}</div>)}
            </li>
          );
        })}
        {!rows.length && <li className="rounded-m border border-line bg-sheet px-4 py-8 text-center text-sm text-muted">{empty ?? "Nothing here yet."}</li>}
      </ul>
      <div role="region" aria-label={caption} tabIndex={0} className="hidden overflow-x-auto rounded-m border border-line bg-sheet lg:block">
        <table className="w-full border-collapse text-sm tabular-nums">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>{cols.map((c) => <th key={c.header} scope="col" className={cn("whitespace-nowrap border-b border-line bg-paper px-4 py-3 text-left text-xs font-semibold text-muted", c.align === "right" && "text-right")}>{c.header}</th>)}</tr>
          </thead>
          <tbody>
            {pg.rows.map((r) => (
              <tr key={rowKey(r)} className="border-b border-line last:border-0">
                {cols.map((c) => <td key={c.header} className={cn("px-4 py-3 align-middle", c.align === "right" && "text-right", c.className)}>{c.cell(r)}</td>)}
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={cols.length} className="px-4 py-10 text-center text-muted">{empty ?? "Nothing here yet."}</td></tr>}
          </tbody>
        </table>
      </div>
      {pageSize && <Pagination page={pg.page} pages={pg.pages} total={pg.total} size={pageSize} onPage={pg.setPage} noun={noun} />}
    </div>
  );
}
