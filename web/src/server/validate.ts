import { z } from "zod";
import { FACT_OPTIONS, FEATURES, PROPERTY_TYPES, legalFor, type EnquiryDetails } from "@/lib/types";
import { mediaProblem, PHOTO_MAX, PHOTO_MIN, VIDEO_MAX } from "@/lib/media";
import { txnProblem } from "@/lib/txn";
import type { LotInput } from "./ops";

// Same rules as the form (src/lib/schemas.ts), checked again on the server.
const schema = z.object({
  title: z.string().trim().min(3, "Enter a title for the listing."),
  type: z.enum(PROPERTY_TYPES),
  city: z.string().trim().min(2, "Enter the district."),
  state: z.string().trim().default(""),
  locality: z.string().trim().default(""),
  address: z.string().trim().min(5, "Enter the full address."),
  mapUrl: z.string().trim().max(500).default("").refine((u) => !u || /^https:\/\/\S+$/.test(u), "Enter a link starting with https://, or leave it empty."),
  description: z.string().trim().default(""),
  base: z.coerce.number().int("Enter whole rupees.").min(1, "Enter a starting price of at least 1 rupee."),
  step: z.coerce.number().int().min(1, "Enter a bid multiple."),
  emd: z.coerce.number().int("Enter whole rupees.").min(1, "Enter earnest money of at least 1 rupee.").optional(), // left out: 10% of the starting price
  start: z.coerce.number().int(),
  end: z.coerce.number().int(),
  extendMin: z.coerce.number().int().min(0).max(30).default(5),
  inspection: z.string().trim().default(""),
  shastra: z.enum([...FACT_OPTIONS.Shastra, ""]).default(""), age: z.enum([...FACT_OPTIONS.Age, ""]).default(""), availability: z.enum([...FACT_OPTIONS.Availability, ""]).default(""), legal: z.enum([...FACT_OPTIONS.Legal, ""]).default(""),
  area: z.coerce.number().int().min(0).default(0),
  amenities: z.array(z.string()).default([]),
  visibility: z.enum(["public", "private"]).default("public"),
  invited: z.array(z.string()).default([]),
  emds: z.record(z.string(), z.coerce.number().int().min(1, "Enter the EMD in whole rupees.")).default({}),
  // Only files uploaded through /api/admin/lots/media (our Blob store) are accepted, in the order given.
  media: z.array(z.object({ type: z.enum(["photo", "video"]), url: z.string().url() }).refine(isOurs, "Use the uploader.")).max(PHOTO_MAX + VIDEO_MAX, "Too many files.").default([]),
});

function isOurs(m: { type: string; url: string }) {
  const u = new URL(m.url);
  return u.protocol === "https:" && u.hostname.endsWith(".public.blob.vercel-storage.com") && (m.type === "photo" ? /\.(jpe?g|png|webp)$/i : /\.(mp4|webm|mov)$/i).test(u.pathname);
}

/** The mode and reference the company types in when it records a payment. */
export function parseTxn(raw: unknown): { txn: { mode: string; ref: string } } | { error: string } {
  const { mode, ref } = (raw ?? {}) as { mode?: unknown; ref?: unknown };
  const m = typeof mode === "string" ? mode : "", r = typeof ref === "string" ? ref.trim() : "";
  const error = txnProblem(m, r);
  return error ? { error } : { txn: { mode: m, ref: r } };
}

/** Photos required: only once photo storage exists, so installs without it (local runs, tests) can still publish. */
export const minPhotos = () => (process.env.BLOB_READ_WRITE_TOKEN ? PHOTO_MIN : 0);

/** A draft needs only the property details; price and times are kept if given and checked when it is published (placeholders otherwise, never shown). */
export function parseLotInput(raw: unknown): { input: LotInput } | { errors: Record<string, string> } {
  const draft = (raw as { draft?: unknown } | null)?.draft === true;
  const r = schema.safeParse(draft ? { ...(raw as object), base: 1, step: 1, emd: 1, start: 1, end: 2 } : raw);
  if (!r.success) {
    const errors: Record<string, string> = {};
    for (const i of r.error.issues) errors[String(i.path[0])] ??= i.message;
    return { errors };
  }
  r.data.amenities = r.data.amenities.filter((a) => FEATURES[r.data.type].includes(a)); // only the features that belong to the chosen type
  if (!legalFor(r.data.type, r.data.amenities).includes(r.data.legal)) r.data.legal = ""; // and only the legal papers that fit it
  if (r.data.visibility === "public") r.data.invited = []; // the form keeps its picks after switching to public; they mean nothing there
  if (draft) {
    // a draft keeps any bidding details already given (whole rupees, real times), so a half-done listing or an imported row loses nothing
    const o = raw as Record<string, unknown>;
    const rupees = (k: string) => (typeof o[k] === "number" && Number.isInteger(o[k]) && (o[k] as number) >= 1 ? (o[k] as number) : 0);
    const ms = (k: string) => { const t = typeof o[k] === "number" ? (o[k] as number) : typeof o[k] === "string" && o[k] ? new Date(o[k] as string).getTime() : NaN; return Number.isFinite(t) && t > 2 ? t : 0; };
    const start = ms("start"), end = ms("end");
    return { input: { ...r.data, base: rupees("base"), step: rupees("step"), emd: rupees("emd"), start: start || 1, end: end > start ? end : 2, draft } };
  }
  if (r.data.visibility === "private" && !r.data.invited.length) return { errors: { invited: "Choose at least one bidder for a private listing." } };
  const mp = mediaProblem(r.data.media, minPhotos());
  if (mp) return { errors: { media: mp } };
  if (r.data.end <= r.data.start) return { errors: { end: "Closing time must be after the opening time." } };
  const emd = r.data.emd ?? Math.round(r.data.base / 10);
  if (emd > r.data.base) return { errors: { emd: "Earnest money cannot be more than the starting price." } };
  return { input: { ...r.data, emd, draft } };
}

const enquiryDetails = z.object({
  type: z.enum(PROPERTY_TYPES), bhk: z.enum(["", "1", "2", "3", "4"]).default(""), area: z.string().regex(/^\d{0,7}$/).default(""), features: z.array(z.string()).default([]),
  shastra: z.enum([...FACT_OPTIONS.Shastra, ""]).default(""), age: z.enum([...FACT_OPTIONS.Age, ""]).default(""),
  availability: z.enum([...FACT_OPTIONS.Availability, ""]).default(""), legal: z.enum([...FACT_OPTIONS.Legal, ""]).default(""),
});

/** The seller's property details. Anything invalid is dropped, and features and legal papers that do not fit the type are removed. */
function cleanDetails(raw: unknown): EnquiryDetails {
  const r = enquiryDetails.safeParse(raw);
  if (!r.success) return {};
  const d = r.data, features = d.features.filter((x) => FEATURES[d.type].includes(x));
  return { ...d, features, legal: legalFor(d.type, features).includes(d.legal) ? d.legal : "" };
}

export function parseEnquiry(f: Record<string, string>): { ok: { name: string; company: string; email: string; phone: string; sellerType: "owner" | "developer" | "buyer"; property: string; city: string; expectedPrice: string; details: EnquiryDetails } } | { errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (!f.name?.trim()) errors.name = "Enter your name.";
  if (!/^(91)?[6-9]\d{9}$/.test((f.phone ?? "").replace(/[\s()+-]/g, ""))) errors.phone = "Enter a 10 digit mobile number.";
  if (f.email?.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) errors.email = "Enter a valid email address, or leave it empty.";
  if (!["owner", "developer", "buyer"].includes(f.sellerType)) errors.sellerType = "Choose one.";
  if (f.sellerType === "developer" && !f.company?.trim()) errors.company = "Enter the company name.";
  if (!f.property?.trim()) errors.property = "Describe the property.";
  if (!f.city?.trim()) errors.city = "Enter the city.";
  if (Object.keys(errors).length) return { errors };
  return { ok: { name: f.name.trim().slice(0, 120), company: f.sellerType === "developer" ? f.company.trim().slice(0, 160) : "", email: (f.email ?? "").trim().slice(0, 200), phone: f.phone.replace(/\D/g, "").slice(-10), sellerType: f.sellerType as "owner" | "developer" | "buyer", property: f.property.trim().slice(0, 300), city: f.city.trim().slice(0, 80), expectedPrice: f.expectedPrice?.trim().slice(0, 60) ?? "", details: cleanDetails((f as { details?: unknown }).details) } };
}

export function parseApplicant(f: Record<string, string>): { ok: { name: string; email: string; phone: string; city: string; address: string } } | { errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (!f.name?.trim()) errors.name = "Enter the full name.";
  if (!/^(\+91[ -]?)?[6-9]\d{9}$/.test(f.phone ?? "")) errors.phone = "Enter a 10 digit mobile number.";
  if (!/^\S+@\S+\.\S+$/.test(f.email ?? "")) errors.email = "Enter a valid email address.";
  if (Object.keys(errors).length) return { errors };
  return { ok: { name: f.name.trim(), email: f.email, phone: f.phone, city: f.city?.trim() || "—", address: f.address?.trim() ?? "" } };
}
