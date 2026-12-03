"use client";
import Link from "next/link";
import { useState } from "react";
import { readSheet } from "read-excel-file/browser";
import { useQueryClient } from "@tanstack/react-query";
import { Icon } from "@/components/icons";
import { Button, LinkButton, PageHeader, Panel, Stack, StatusBadge, buttonClass, cn } from "@/components/ui";
import { api } from "@/lib/api";
import { MAX_ROWS, parseCsv, readSheetRows, type Cell, type SheetRow } from "@/lib/sheet-import";

type Result = { row: number; id?: number; photos?: number; failed?: string[]; errors?: Record<string, string> };
const PARALLEL = 4;

/** Bulk upload: fill the template, upload it, check every row, then import the ticked rows as drafts. Nothing is published. */
export default function ImportListings() {
  const qc = useQueryClient();
  const [file, setFile] = useState(""), [rows, setRows] = useState<SheetRow[] | null>(null), [error, setError] = useState("");
  const [skip, setSkip] = useState<number[]>([]), [done, setDone] = useState<Result[] | null>(null), [sent, setSent] = useState(-1);
  const ready = (rows ?? []).filter((r) => r.value && !skip.includes(r.row)), bad = (rows ?? []).filter((r) => !r.value);

  async function choose(f: File | undefined) {
    if (!f) return;
    setFile(f.name); setRows(null); setError(""); setSkip([]); setDone(null);
    try {
      const cells: Cell[][] = /\.csv$/i.test(f.name) ? parseCsv(await f.text()) : (await readSheet(f)) as unknown as Cell[][];
      const r = readSheetRows(cells);
      if (r.error) setError(r.error); else if (!r.rows.length) setError("The file has no properties in it yet."); else setRows(r.rows);
    } catch { setError("This file could not be read. Upload the .xlsx template (or a .csv saved from it)."); }
  }

  // One row per request, PARALLEL at once: each request gets its own server and its own time limit, so photo downloads overlap.
  async function run() {
    const out: Result[] = new Array(ready.length);
    let next = 0, finished = 0;
    setSent(0);
    const worker = async () => {
      while (next < ready.length) {
        const i = next++, x = ready[i];
        try {
          const r = await api<{ results: Result[] }>("/admin/lots/import", { body: { file, rows: [{ row: x.row, ...x.value }] } });
          out[i] = r.results[0];
        } catch (e) {
          out[i] = { row: x.row, errors: { "": e instanceof Error ? e.message : "Could not import." } };
        }
        setSent(++finished);
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    setSent(-1); setDone(out);
    qc.invalidateQueries({ queryKey: ["lots"] });
  }

  const made = (done ?? []).filter((r) => r.id), noPhotos = made.filter((r) => !r.photos), skipped = (done ?? []).filter((r) => !r.id);
  const titleOf = (n: number) => rows?.find((r) => r.row === n)?.title ?? "";

  return (
    <Stack>
      <PageHeader title="Bulk upload" description={`Add up to ${MAX_ROWS} properties from one Excel sheet. Every row becomes a draft for you to check and publish.`} />

      {done ? (
        <Panel title="Done">
          <p className="text-sm"><b>{made.length} {made.length === 1 ? "draft" : "drafts"} created</b>{noPhotos.length > 0 && <> · {noPhotos.length} need photos</>}{skipped.length > 0 && <> · {skipped.length} {skipped.length === 1 ? "row" : "rows"} skipped</>}</p>
          {(skipped.length > 0 || made.some((r) => r.failed?.length)) && <ul className="mt-3 grid gap-2 text-sm">
            {skipped.map((r) => <li key={r.row} className="rounded-s bg-brick-soft px-3 py-2 text-brick">Row {r.row}, {titleOf(r.row)}: {Object.values(r.errors ?? {}).join(" ")}</li>)}
            {made.filter((r) => r.failed?.length).map((r) => <li key={r.row} className="rounded-s bg-warn-bg px-3 py-2 text-warn-fg">Row {r.row}, {titleOf(r.row)}: {r.failed!.length} {r.failed!.length === 1 ? "photo" : "photos"} could not be downloaded. {r.failed!.join(" ")}</li>)}
          </ul>}
          <div className="mt-4 flex flex-wrap gap-2">
            <LinkButton href="/admin/listings#drafts">Review drafts</LinkButton>
            <Button variant="secondary" onClick={() => { setRows(null); setDone(null); setFile(""); }}>Upload another file</Button>
          </div>
        </Panel>
      ) : (
        <>
          <Panel title="1. Fill in the template">
            <p className="text-sm text-muted">One row per property. The template has the columns, drop-down choices and a sheet explaining each column. Prices and times are optional; photos are links.</p>
            <a href="/listing-template.xlsx" download className={cn(buttonClass("secondary"), "mt-3 no-underline")}><Icon name="file" className="size-4" />Download the template</a>
          </Panel>

          <Panel title="2. Upload it">
            <label className={cn("grid cursor-pointer justify-items-center gap-1 rounded-m border-2 border-dashed border-line-strong bg-paper px-4 py-6 text-center", sent >= 0 && "pointer-events-none opacity-60")}>
              <Icon name="plus" className="size-6 text-live" />
              <b className="text-sm font-semibold">{file || "Choose the filled-in sheet"}</b>
              <span className="text-xs text-muted">Excel (.xlsx) or .csv</span>
              <input type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" className="sr-only" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            {error && <p role="alert" className="mt-3 rounded-s bg-brick-soft px-3 py-2 text-sm text-brick">{error}</p>}
          </Panel>

          {rows && (
            <Panel title="3. Check and import">
              <p className="text-sm" aria-live="polite"><b>{ready.length} ready</b>{bad.length > 0 && <> · <span className="text-brick">{bad.length} need fixing</span> (fix them in the sheet and upload it again, or import the rest now)</>}</p>
              <ul className="mt-3 grid gap-2">{rows.map((r) => (
                <li key={r.row} className={cn("flex items-start gap-3 rounded-m border p-3 text-sm", r.value ? "border-line bg-sheet" : "border-brick bg-brick-soft")}>
                  {r.value
                    ? <input type="checkbox" aria-label={`Import row ${r.row}, ${r.title}`} checked={!skip.includes(r.row)} onChange={() => setSkip(skip.includes(r.row) ? skip.filter((x) => x !== r.row) : [...skip, r.row])} className="mt-0.5 size-5 shrink-0 accent-[var(--cta)]" />
                    : <Icon name="x" className="mt-0.5 size-5 shrink-0 text-brick" />}
                  <span className="min-w-0 flex-1">
                    <b className="block font-semibold">Row {r.row} · {r.title}</b>
                    {r.value
                      ? <span className="text-muted">{[r.value.type === "Plots" ? "Plot" : String(r.value.type), String(r.value.city), (r.value.photos as string[]).length ? `${(r.value.photos as string[]).length} photo links` : "no photos"].join(" · ")}</span>
                      : <ul className="mt-0.5 list-disc pl-4 text-brick">{r.problems.map((p) => <li key={p}>{p}</li>)}</ul>}
                  </span>
                  {r.value && <StatusBadge kind="ok">Ready</StatusBadge>}
                </li>
              ))}</ul>
              <div className="sticky bottom-0 -mx-4 mt-4 flex items-center gap-3 border-t border-line bg-sheet px-4 py-3 md:static md:mx-0 md:border-0 md:p-0">
                <Button disabled={!ready.length || sent >= 0} onClick={run}>{sent >= 0 ? `Importing… ${sent} of ${ready.length} done` : `Import ${ready.length} as ${ready.length === 1 ? "a draft" : "drafts"}`}</Button>
                <Link href="/admin/listings" className="text-sm">Cancel</Link>
              </div>
            </Panel>
          )}
        </>
      )}
    </Stack>
  );
}
