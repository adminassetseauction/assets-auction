import { auth, body, fail, json } from "@/server/http";
import { auditImport, createLot } from "@/server/ops";
import { importPhoto } from "@/server/photo-import";
import { parseLotInput } from "@/server/validate";

export const maxDuration = 60; // photos are downloaded while the request waits

type Row = Record<string, unknown> & { row: number; photos?: unknown };

/**
 * Bulk upload: a batch of up to 10 sheet rows (the page sends them in batches). Every row becomes a draft, never a live listing,
 * checked by the same rules as the form. Its photo links are downloaded and stored; a photo that fails does not stop the row.
 */
export async function POST(req: Request) {
  const u = await auth(req, "admin");
  if (u instanceof Response) return u;
  const { rows, file } = await body<{ rows?: Row[]; file?: string }>(req);
  if (!Array.isArray(rows) || !rows.length || rows.length > 10) return fail("Send 1 to 10 rows at a time.", 400);
  const out = [];
  for (const r of rows) {
    const links = (Array.isArray(r.photos) ? r.photos : []).filter((x): x is string => typeof x === "string").slice(0, 10);
    const got: (string | null)[] = new Array(links.length).fill(null), failed: string[] = [];
    // all of a row's photos (10 at most) download at once
    await Promise.all(links.map(async (l, i) => { try { got[i] = await importPhoto(l); } catch (e) { failed.push(`${l}: ${e instanceof Error ? e.message : "could not download"}`); } }));
    const media = got.filter((x): x is string => !!x).map((url) => ({ type: "photo", url }));
    const p = parseLotInput({ ...r, media, visibility: "public", invited: [], draft: true });
    if ("errors" in p) { out.push({ row: r.row, errors: p.errors }); continue; }
    const lot = await createLot(p.input, u.id);
    out.push({ row: r.row, id: lot.id, photos: media.length, failed });
  }
  const made = out.filter((x) => "id" in x).length;
  if (made) await auditImport(u.id, typeof file === "string" ? file : "sheet", made);
  return json({ results: out });
}
