import { lookup } from "node:dns/promises";
import { put } from "@vercel/blob";
import { PHOTO_BYTES, PHOTO_TYPES } from "@/lib/media";

// Photo links from a bulk-upload sheet, fetched by the server and copied into photo storage. The links come from a
// spreadsheet, so each one is treated as untrusted: https only, never an address inside our own network (checked after
// the name is looked up, again on every redirect), images only, 8 MB at most, 10 seconds at most.

const isPrivate = (ip: string): boolean =>
  /^(0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|22[4-9]\.|2[3-5]\d\.)/.test(ip)
  || ip === "::" || ip === "::1" || /^(fc|fd|fe[89ab])/i.test(ip) || (ip.toLowerCase().startsWith("::ffff:") && isPrivate(ip.slice(7)));

async function checked(u: string): Promise<URL> {
  const url = URL.canParse(u) ? new URL(u) : null;
  if (!url) throw new Error("That is not a web link.");
  if (url.protocol !== "https:") throw new Error("Only https links can be used.");
  const addrs = await lookup(url.hostname, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivate(a.address))) throw new Error("That address cannot be used.");
  // ponytail: the name is looked up again by fetch, so a host that changes its answer in between could slip past; a pinned-IP agent closes that
  return url;
}

/** A Google Drive share link, as a direct download. Other links are left as they are. */
export function directLink(u: string) {
  const id = /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([\w-]{10,})/.exec(u)?.[1];
  return id ? `https://drive.google.com/uc?export=download&id=${id}` : u;
}

/** Download one photo link and store it. Returns its stored address, or throws a reason fit to show the admin. */
export async function importPhoto(link: string): Promise<string> {
  let url = await checked(directLink(link.trim())); // a bad link says why, whatever the setup
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error("Photo storage is not set up here.");
  for (let hop = 0; hop < 4; hop++) {
    const r = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(10_000) });
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { url = await checked(new URL(r.headers.get("location")!, url).toString()); continue; }
    if (!r.ok || !r.body) throw new Error(`The link answered ${r.status}.`);
    const type = (r.headers.get("content-type") ?? "").split(";")[0].trim();
    if (!PHOTO_TYPES.includes(type)) throw new Error("The link is not a JPG, PNG or WebP photo (a Drive link must be shared as 'Anyone with the link').");
    if (Number(r.headers.get("content-length") ?? 0) > PHOTO_BYTES) throw new Error("The photo is over 8 MB.");
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const c of r.body as unknown as AsyncIterable<Uint8Array>) {
      size += c.length;
      if (size > PHOTO_BYTES) throw new Error("The photo is over 8 MB.");
      chunks.push(c);
    }
    const blob = await put(`lots/import.${type.split("/")[1]}`, Buffer.concat(chunks), { access: "public", contentType: type, addRandomSuffix: true });
    return blob.url;
  }
  throw new Error("The link redirects too many times.");
}
