import { FACT_OPTIONS, FEATURES, legalFor, type PropertyType } from "./types";

// Reads the bulk-upload sheet (public/listing-template.xlsx, built by scripts/make-listing-template.py) into draft listings.
// Columns are found by their names, so their order does not matter; every problem is said in plain words with its row number.

export type Cell = string | number | boolean | Date | null | undefined;
export interface SheetRow { row: number; title: string; value?: Record<string, unknown>; problems: string[] }

const COLS = {
  title: "Title", type: "Property type", city: "City", state: "State", locality: "Locality", address: "Address", mapUrl: "Map link",
  area: "Area", amenities: "Land type or amenities", shastra: "Shastra", age: "Property age", availability: "Possession status",
  legal: "Legal documents", description: "Description", base: "Starting price", step: "Bid step", emd: "EMD", start: "Auction starts",
  end: "Auction ends", inspection: "Inspection", photos: "Photo links",
} as const;
type Key = keyof typeof COLS;
const norm = (s: unknown) => String(s ?? "").toLowerCase().replace(/[^a-z]/g, "");
const TYPE_WORDS: Record<string, PropertyType> = {
  plotorland: "Plots", plot: "Plots", plots: "Plots", land: "Plots", flatorapartment: "Apartment", flat: "Apartment", apartment: "Apartment",
  independenthouse: "Independent bungalow", house: "Independent bungalow", independentbungalow: "Independent bungalow", bungalow: "Independent bungalow",
  villa: "Independent villa", independentvilla: "Independent villa",
};
export const MAX_ROWS = 200;
const EXAMPLE_TITLE = "3 BHK apartment, Anna Nagar";

const text = (c: Cell) => (c instanceof Date ? "" : String(c ?? "").trim());
/** Whole rupees from 9800000, "98,00,000" or "₹98,00,000"; null when empty, NaN when it is not a number. */
const rupees = (c: Cell) => { const t = typeof c === "number" ? String(c) : text(c).replace(/[₹,\s]/g, ""); return t === "" ? null : Number(t); };
/** A time from a date cell, "05-11-2026 10:00" (day first) or "2026-11-05 10:00"; 0 when empty, NaN when unreadable. */
function time(c: Cell): number {
  if (c instanceof Date) return c.getTime();
  const t = text(c);
  if (!t) return 0;
  const m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:[ T](\d{1,2})[:.](\d{2}))?$/.exec(t) ?? /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?$/.exec(t);
  if (!m) return NaN;
  const [d, mo, y] = m[1].length === 4 ? [m[3], m[2], m[1]] : [m[1], m[2], m[3]];
  const ms = new Date(+y, +mo - 1, +d, +(m[4] ?? 0), +(m[5] ?? 0)).getTime();
  return new Date(ms).getDate() === +d ? ms : NaN; // 31-02-2026 is not a date
}
const pick = (c: Cell, opts: readonly string[]) => { const t = text(c); return t ? opts.find((o) => norm(o) === norm(t)) ?? null : ""; };

/** The sheet's rows (first row the column names) as drafts to import, or as problems to fix. Empty rows are skipped. */
export function readSheetRows(cells: Cell[][]): { rows: SheetRow[]; error?: string } {
  const [head = [], ...body] = cells;
  const at = {} as Record<Key, number>;
  for (const [k, name] of Object.entries(COLS) as [Key, string][]) at[k] = head.findIndex((h) => norm(h).startsWith(norm(name)));
  const missing = (["title", "type", "city", "state", "address"] as Key[]).filter((k) => at[k] < 0).map((k) => COLS[k]);
  if (missing.length) return { rows: [], error: `This does not look like the listing template: no ${missing.join(", ")} column. Download the template and copy your rows into it.` };
  const filled = body.map((r, i) => ({ r, n: i + 2 })).filter(({ r }) => r.some((c) => text(c) !== "" || c instanceof Date || typeof c === "number"));
  if (filled.length > MAX_ROWS) return { rows: [], error: `The file has ${filled.length} properties; upload at most ${MAX_ROWS} at a time.` };

  return { rows: filled.map(({ r, n }) => {
    const get = (k: Key): Cell => (at[k] >= 0 ? r[at[k]] : "");
    const problems: string[] = [];
    const title = text(get("title")), city = text(get("city")), state = text(get("state")), address = text(get("address"));
    const type = TYPE_WORDS[norm(get("type"))];
    if (title === EXAMPLE_TITLE) problems.push("This is the example row: replace it with a property or delete it.");
    if (title.length < 3) problems.push("Title is empty.");
    if (!type) problems.push(text(get("type")) ? `"${text(get("type"))}" is not a property type. Use Plot or land, Flat or apartment, Independent house or Villa.` : "Property type is empty.");
    if (city.length < 2) problems.push("City is empty.");
    if (state.length < 2) problems.push("State is empty.");
    if (address.length < 5) problems.push("Address is empty or too short.");
    const mapUrl = text(get("mapUrl"));
    if (mapUrl && !/^https:\/\/\S+$/.test(mapUrl)) problems.push("Map link must start with https://.");
    const area = text(get("area")).replace(/[,\s]|sq\.?\s*ft/gi, "");
    if (area && !/^\d+$/.test(area)) problems.push("Area must be a number of square feet, e.g. 1450.");

    const feats = text(get("amenities")).split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
    const amenities = type ? feats.map((x) => FEATURES[type].find((f) => norm(f) === norm(x)) ?? null) : [];
    if (type) feats.forEach((x, i) => { if (!amenities[i]) problems.push(`"${x}" is not a ${type === "Plots" ? "land type" : "amenity"} for this property type.`); });
    const opts = { shastra: FACT_OPTIONS.Shastra, age: FACT_OPTIONS.Age, availability: FACT_OPTIONS.Availability, legal: type ? legalFor(type, amenities.filter((x): x is string => !!x)) : FACT_OPTIONS.Legal } as const;
    const facts = Object.fromEntries((Object.keys(opts) as (keyof typeof opts)[]).map((k) => {
      const v = pick(get(k), opts[k]);
      if (v === null) problems.push(`"${text(get(k))}" is not a choice for ${COLS[k]}. Pick from the list in the template.`);
      return [k, v ?? ""];
    }));

    const money = Object.fromEntries((["base", "step", "emd"] as const).map((k) => {
      const v = rupees(get(k));
      const ok = v !== null && Number.isInteger(v) && v >= 1;
      if (v !== null && !ok) problems.push(`${COLS[k]} must be whole rupees, e.g. 9800000.`);
      return [k, ok ? v : null];
    })) as Record<"base" | "step" | "emd", number | null>;
    if (money.base && money.emd && money.emd > money.base) problems.push("EMD cannot be more than the starting price.");
    const start = time(get("start")), end = time(get("end"));
    if (Number.isNaN(start)) problems.push("Auction starts is not a date and time like 05-11-2026 10:00.");
    if (Number.isNaN(end)) problems.push("Auction ends is not a date and time like 07-11-2026 17:00.");
    if (start > 0 && end > 0 && end <= start) problems.push("Auction ends must be after it starts.");

    const photos = text(get("photos")).split(/[\s,]+/).filter(Boolean);
    if (photos.some((p) => !/^https:\/\/\S+$/.test(p))) problems.push("Every photo link must start with https://.");
    if (photos.length > 10) problems.push(`${photos.length} photo links; at most 10.`);

    return { row: n, title: title || "(no title)", problems, value: problems.length ? undefined : {
      title, type, city, state, address, mapUrl, locality: text(get("locality")), description: text(get("description")), inspection: text(get("inspection")),
      area, amenities, ...facts, ...money, start: start || undefined, end: end || undefined, extendMin: 5, photos,
    } };
  }) };
}

/** A CSV file as rows of cells (quoted fields, doubled quotes and line breaks inside quotes are understood). */
export function parseCsv(src: string): string[][] {
  const rows: string[][] = [[""]];
  let q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i], row = rows[rows.length - 1];
    if (q) { if (c === '"' && src[i + 1] === '"') { row[row.length - 1] += '"'; i++; } else if (c === '"') q = false; else row[row.length - 1] += c; }
    else if (c === '"') q = true;
    else if (c === ",") row.push("");
    else if (c === "\n") rows.push([""]);
    else if (c !== "\r") row[row.length - 1] += c;
  }
  return rows;
}

