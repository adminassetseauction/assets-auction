"use client";
import { useEffect, useRef, useState } from "react";
import { upload } from "@vercel/blob/client";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Modal } from "./modal";
import { api } from "@/lib/api";
import { usePeople } from "@/lib/queries";
import { inr, when } from "@/lib/format";
import { lotSchema, type LotForm } from "@/lib/schemas";
import { kindOf, mediaProblem, PHOTO_BYTES, PHOTO_MAX, PHOTO_TYPES, VIDEO_BYTES, VIDEO_MAX, VIDEO_TYPES, type Media } from "@/lib/media";
import { ApiError, FACT_OPTIONS, FEATURES, PROPERTY_TYPES, legalFor, type LotSummary } from "@/lib/types";
import { SearchBox, matches } from "./filters";
import { Field, TextInput, inputClass, moneyHint } from "./forms";
import { useUi } from "./providers";
import { ICONS } from "./filter-panel";
import { Icon } from "./icons";
import { Button, LinkButton, Panel, cn } from "./ui";

const nowMs = () => Date.now();
/** The details every type has, as the form holds them. Area is whichever the lot states, in whole square feet. */
const detailsOf = (l: LotSummary) => ({ shastra: l.facts.Shastra ?? "", age: l.facts.Age ?? "", availability: l.facts.Availability ?? "", legal: l.facts.Legal ?? "",
  area: (/([\d,]+)\s*sq/i.exec(l.facts.Area ?? l.facts["Carpet area"] ?? l.facts["Plot area"] ?? "")?.[1] ?? "").replace(/,/g, ""), amenities: l.amenities } as Pick<LotForm, "shastra" | "age" | "availability" | "legal" | "area" | "amenities">);
const toLocal = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

/** Create or edit a property. Same rules as the server; errors appear next to the field. */
export function ListingForm({ lot }: { lot?: LotSummary }) {
  const router = useRouter(), qc = useQueryClient(), { toast } = useUi();
  const locked = !!lot && lot.bidCount > 0; // price rules cannot change once bidding has begun
  const isNew = !lot || lot.draft; // bidding details are still to be set; a draft can be saved without them
  const [saving, setSaving] = useState(false), [step, setStep] = useState(0), [saved, setSaved] = useState<"" | "yes" | "no">(""), [visited, setVisited] = useState<number[]>([]);
  const [savedId, setSavedId] = useState<number | null>(lot?.id ?? null); // a new listing is created by its first "Save & next", then updated
  const { register, handleSubmit, control, setError, setValue, trigger, getValues, formState: { errors, isSubmitting } } = useForm<LotForm>({
    resolver: zodResolver(lotSchema),
    defaultValues: lot
      ? { title: lot.title, type: lot.type, city: lot.city, state: lot.state, locality: lot.locality, address: lot.address, mapUrl: lot.mapUrl, description: lot.description, base: lot.base || undefined, step: lot.step || 100_000, emd: lot.emd || undefined, extendMin: lot.extendMin, start: lot.start > 2 ? toLocal(lot.start) : "", end: lot.end > 2 ? toLocal(lot.end) : "", inspection: lot.inspection, visibility: lot.visibility, invited: lot.invited, media: lot.media, ...detailsOf(lot) }
      : { type: "Apartment", locality: "", mapUrl: "", description: "", inspection: "", extendMin: 5, step: 100_000, visibility: "public", invited: [], media: [], shastra: "", age: "", availability: "", legal: "", area: "", amenities: [] },
  });
  const base = useWatch({ control, name: "base" }), emd = useWatch({ control, name: "emd" });
  // EMD follows 10% of the starting price until the admin types their own amount.
  const emdAuto = useRef(!lot || (lot.draft && !lot.emd) || lot.emd === Math.round(lot.base / 10)); // a draft with its own EMD (typed, or imported) keeps it
  useEffect(() => { if (emdAuto.current && base >= 1) setValue("emd", Math.round(base / 10)); }, [base, setValue]);
  const type = useWatch({ control, name: "type" }), amenities = useWatch({ control, name: "amenities" }) ?? [];
  const start = useWatch({ control, name: "start" }), end = useWatch({ control, name: "end" }), bidStep = useWatch({ control, name: "step" });
  const watched = useWatch({ control });
  const ready = base >= 1 && !!start && !!end; // price and times given; otherwise it saves as a draft
  const visibility = useWatch({ control, name: "visibility" });
  const invited = useWatch({ control, name: "invited" }) ?? [];
  const { data: people } = usePeople();
  const bidders = (people ?? []).filter((p) => p.active);
  const [pq, setPq] = useState("");
  // EMD the company already received, by bidder id. Asked in a popup the moment a bidder is added.
  const [emds, setEmds] = useState<Record<string, number>>({});
  const [ask, setAsk] = useState<{ id: string; name: string } | null>(null), [amt, setAmt] = useState(""), [amtErr, setAmtErr] = useState("");
  const setInvited = (ids: string[]) => { setValue("invited", ids, { shouldValidate: true }); setEmds((m) => Object.fromEntries(Object.entries(m).filter(([id]) => ids.includes(id)))); };
  const askEmd = (p: { id: string; name: string }) => { setAsk(p); setAmt(String(emds[p.id] ?? (emd >= 1 ? emd : ""))); setAmtErr(""); };
  function saveEmd() {
    if (!ask) return;
    const n = Number(amt);
    if (!(Number.isInteger(n) && n >= 1)) return setAmtErr("Enter the amount in whole rupees.");
    setEmds((m) => ({ ...m, [ask.id]: n }));
    setAsk(null);
  }
  function clearEmd() {
    if (ask) setEmds(({ [ask.id]: _, ...rest }) => rest);
    setAsk(null);
  }
  const shown = bidders.filter((p) => matches(pq, p.name, p.username));

  const media = useWatch({ control, name: "media" }) ?? [];
  const [busy, setBusy] = useState(0); // files still uploading
  const [minPhotos, setMinPhotos] = useState(0);
  useEffect(() => { api<{ minPhotos: number }>("/admin/lots/media").then((r) => setMinPhotos(r.minPhotos), () => {}); }, []);
  const count = (k: Media["type"]) => media.filter((m) => m.type === k).length;
  const setMedia = (list: Media[]) => setValue("media", list, { shouldValidate: true });
  const move = (i: number, d: -1 | 1) => { const l = [...media]; [l[i], l[i + d]] = [l[i + d], l[i]]; setMedia(l); };

  /** Upload the chosen files straight to storage, one after another, adding each to the end of the list. */
  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    let list = media;
    for (const f of Array.from(files)) {
      const kind = kindOf(f.type);
      const bad = !kind ? "is not a JPG, PNG, WebP, MP4, WebM or MOV file."
        : list.filter((m) => m.type === kind).length >= (kind === "photo" ? PHOTO_MAX : VIDEO_MAX) ? (kind === "photo" ? `Up to ${PHOTO_MAX} photos.` : `Up to ${VIDEO_MAX} video.`)
        : f.size > (kind === "photo" ? PHOTO_BYTES : VIDEO_BYTES) ? `is over ${kind === "photo" ? "8" : "50"} MB.` : null;
      if (bad || !kind) { toast(`${f.name}: ${bad}`, "bad"); continue; }
      setBusy((n) => n + 1);
      try {
        const b = await upload(`lots/${f.name.replace(/[^\w.-]/g, "_")}`, f, { access: "public", handleUploadUrl: "/api/admin/lots/media", clientPayload: kind, multipart: kind === "video" });
        list = [...list, { type: kind, url: b.url }]; setMedia(list);
      } catch (e) { toast(`${f.name}: ${e instanceof Error ? e.message : "Upload failed."}`, "bad"); }
      setBusy((n) => n - 1);
    }
  }

  async function send(body: object, done: string, stay = false): Promise<boolean> {
    const id = savedId;
    try {
      const r = await api<{ id: number }>(id ? `/admin/lots/${id}` : "/admin/lots", { method: id ? "PUT" : "POST", body: { ...body, emds } });
      setSavedId(r?.id ?? id);
      qc.invalidateQueries({ queryKey: ["lots"] }); qc.invalidateQueries({ queryKey: ["admin", "stats"] });
      if (stay) return true;
      toast(done, "ok");
      router.push("/admin/listings");
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors) {
        for (const [k, m] of Object.entries(e.fieldErrors)) setError(k as keyof LotForm, { message: m });
        setStep(Math.max(0, stepOf(Object.keys(e.fieldErrors)))); // show the step with the problem
      } else toast(e instanceof Error ? e.message : "Could not save.", "bad");
      return false;
    }
  }

  const publish = handleSubmit(async (v) => {
    const start = new Date(v.start).getTime(), end = new Date(v.end).getTime();
    const mp = mediaProblem(v.media, minPhotos);
    if (mp) { setStep(1); return setError("media", { message: mp }); }
    if (isNew && start <= nowMs()) { setStep(2); return setError("start", { message: "Opening time must be in the future." }); }
    await send({ ...v, start, end, draft: false }, isNew ? "Listing published. Bidding opens at the time you set." : "Listing saved.");
  }, (errs) => setStep(Math.max(0, stepOf(Object.keys(errs))))); // jump to the first step with a problem
  const submit = (e: { preventDefault(): void }) => { e.preventDefault(); return isNew && !ready ? saveDraft() : publish(); };

  /** "Save & next": the property step must be complete; a new listing or draft is saved as a draft on the way. */
  async function next() {
    if (isNew) {
      // a draft needs the property details; without them the step still moves on, and Publish checks everything at the end
      const complete = await trigger(["title", "type", "city", "state", "address", "mapUrl"], { shouldFocus: false });
      setSaving(true);
      // "no" means the property details are missing; a save the server refuses shows its own reason next to the field instead
      setSaved(!complete ? "no" : (await send({ ...getValues(), draft: true }, "", true)) ? "yes" : "");
      setSaving(false);
    }
    go(step + 1);
  }
  const go = (i: number) => { setVisited((v) => [...new Set([...v, step])]); setStep(i); scrollTo({ top: 0 }); };

  /** Check only the property details; price, times and bidders can wait. */
  async function saveDraft() {
    if (!(await trigger(["title", "type", "city", "state", "address", "mapUrl"]))) return;
    setSaving(true);
    await send({ ...getValues(), draft: true }, "Draft saved. Add the bidding details when you are ready to start.");
    setSaving(false);
  }

  const STEPS = ["Property", "Photos", "Auction terms", "Who can bid"] as const, SHORT_STEPS = ["Property", "Photos", "Terms", "Bidders"];
  const STEP_FIELDS: (keyof LotForm)[][] = [
    ["title", "type", "city", "state", "locality", "address", "mapUrl", "description", "area", "shastra", "age", "availability", "legal", "amenities"],
    ["media"], ["base", "step", "emd", "extendMin", "start", "end"], ["visibility", "invited"],
  ];
  const stepOf = (keys: string[]) => STEP_FIELDS.findIndex((f) => f.some((k) => keys.includes(k)));
  const pickType = (t: string) => { setValue("type", t as LotForm["type"], { shouldValidate: true }); setValue("amenities", []); setValue("legal", ""); };
  const extendMin = useWatch({ control, name: "extendMin" });
  const pill = (on: boolean) => cn("min-h-9 rounded-full border-[1.5px] px-3.5 text-sm font-semibold transition", on ? "border-live bg-live text-on-cta" : "border-line bg-paper hover:border-line-strong");
  const ms = (v: string) => (v ? new Date(v).getTime() : 0);

  return (
    <Panel className="p-0 max-md:-mx-4 max-md:rounded-none max-md:border-x-0 md:p-0">
      {/* progress: the steps, tappable, with a bar under each */}
      <ol aria-label="Steps" className="grid grid-cols-4 gap-1.5 border-b border-line px-4 pb-3 pt-4 md:px-6">
        {STEPS.map((s, i) => {
          const bad = STEP_FIELDS[i].some((k) => errors[k]), done = visited.includes(i) && !bad && step !== i;
          return (
            <li key={s}><button type="button" onClick={() => go(i)} aria-current={step === i ? "step" : undefined} aria-label={`${s}${bad ? ", has a problem" : done ? ", visited" : ""}`} className="grid min-h-11 w-full content-start gap-1.5 text-left">
              <i className={cn("block h-1 rounded-full", bad ? "bg-brick" : step === i || done ? "bg-live" : "bg-line")} />
              <span className={cn("flex items-center gap-1 truncate text-xs", step === i ? "font-semibold text-ink" : bad ? "font-semibold text-brick" : "text-muted")}>
                {bad ? <b aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-brick" /> : done && <Icon name="check" className="size-3 shrink-0 text-live" />}
                <span className="lg:hidden">{SHORT_STEPS[i]}</span><span className="max-lg:hidden">{s}</span>
              </span>
            </button></li>
          );
        })}
      </ol>
      <form onSubmit={submit} noValidate className="grid gap-4 px-4 pb-4 pt-4 md:px-6 md:pb-6">
        <h2 className="text-[17px] lg:text-lg">Step {step + 1} of 4 · {STEPS[step]}</h2>

        <div hidden={step !== 0} className="grid gap-4 md:grid-cols-2">
          <div role="radiogroup" aria-label="Property type" className="grid gap-1.5 md:col-span-2">
            <span className="text-sm font-medium">Property type</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{PROPERTY_TYPES.map((t) => (
              <button key={t} type="button" role="radio" aria-checked={type === t} onClick={() => pickType(t)}
                className={cn("flex min-h-11 items-center gap-2 rounded-[10px] border-[1.5px] px-2.5 text-left text-sm font-semibold", type === t ? "border-live bg-leaf-soft text-live" : "border-line")}>
                <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0 fill-none stroke-current" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[t]} /></svg>{t === "Plots" ? "Plot" : t}
              </button>
            ))}</div>
          </div>
          <Field className="md:col-span-2" label="Title" error={errors.title?.message}>{(a) => <TextInput {...a} placeholder="e.g. 3 BHK apartment, Sterling Heights" {...register("title")} />}</Field>
          <Field label="District" error={errors.city?.message}>{(a) => <TextInput {...a} {...register("city")} />}</Field>
          <Field label="State" error={errors.state?.message}>{(a) => <TextInput {...a} {...register("state")} />}</Field>
          <Field label="Locality (admin only)" error={errors.locality?.message}>{(a) => <TextInput {...a} {...register("locality")} />}</Field>
          <Field label="Address (admin only)" error={errors.address?.message}>{(a) => <TextInput {...a} {...register("address")} />}</Field>
          <Field className="md:col-span-2" label="Map link (optional)" error={errors.mapUrl?.message} hint="A Google Maps link to the property. Only the company can see it; bidders never do.">{(a) => <TextInput {...a} type="url" inputMode="url" placeholder="https://maps.app.goo.gl/..." {...register("mapUrl")} />}</Field>
          <Field label="Area (sq ft)" error={errors.area?.message}>{(a) => <TextInput {...a} inputMode="numeric" placeholder="e.g. 1450" {...register("area")} />}</Field>
          <Field className="md:col-span-2" label="Description" error={errors.description?.message}>{(a) => <textarea {...a} rows={3} className={inputClass} {...register("description")} />}</Field>
          <div role="group" aria-label={type === "Plots" ? "Land type" : "Amenities"} className="grid gap-1.5 md:col-span-2">
            <span className="text-sm font-medium">{type === "Plots" ? "Land type" : "Amenities"}</span>
            <div className="flex flex-wrap gap-2">{FEATURES[type].map((x) => (
              <button key={x} type="button" aria-pressed={amenities.includes(x)} className={pill(amenities.includes(x))} onClick={() => {
                const next = amenities.includes(x) ? amenities.filter((y) => y !== x) : [...amenities, x];
                setValue("amenities", next);
                if (!legalFor(type, next).includes(getValues("legal"))) setValue("legal", ""); // a legal choice the features rule out is cleared
              }}>{x}</button>
            ))}</div>
          </div>
          {([["shastra", "Shastra", FACT_OPTIONS.Shastra], ["age", "Property age", FACT_OPTIONS.Age], ["availability", "Possession status", FACT_OPTIONS.Availability], ["legal", "Legal documents", legalFor(type, amenities)]] as const)
            .filter(([k]) => type !== "Plots" || (k !== "availability" && k !== "age")).map(([k, label, opts]) => (
              <div key={k} role="radiogroup" aria-label={label} className="grid gap-1.5 md:col-span-2">
                <span className="text-sm font-medium">{label} <span className="font-normal text-muted">(optional)</span></span>
                <div className="flex flex-wrap gap-2">{opts.map((o) => (
                  <button key={o} type="button" role="radio" aria-checked={watched[k] === o} className={pill(watched[k] === o)} onClick={() => setValue(k, (watched[k] === o ? "" : o) as never)}>{o}</button>
                ))}</div>
              </div>
            ))}
        </div>

        <div hidden={step !== 1} className="grid gap-3">
          <label className={cn("grid cursor-pointer justify-items-center gap-1 rounded-m border-2 border-dashed border-line-strong bg-paper px-4 py-6 text-center", busy > 0 && "pointer-events-none opacity-60")}>
            <Icon name="plus" className="size-6 text-live" />
            <b className="text-sm font-semibold">{busy > 0 ? "Uploading…" : "Add photos or a video"}</b>
            <span className="text-xs text-muted">JPG, PNG or WebP up to 8 MB, up to {PHOTO_MAX} photos. One MP4, WebM or MOV up to 50 MB.</span>
            <input type="file" accept={[...PHOTO_TYPES, ...VIDEO_TYPES].join(",")} multiple disabled={busy > 0} onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} className="sr-only" />
          </label>
          {errors.media?.message && <p role="alert" className="text-xs font-medium text-brick">{errors.media.message}</p>}
          <p role="status" className="text-sm text-muted">{count("photo")} of {PHOTO_MAX} photos, {count("video")} of {VIDEO_MAX} video. The first photo is the cover; use the arrows to change the order.</p>
          {media.length > 0 && <ol aria-label="Order on the listing page" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{media.map((m, i) => (
            <li key={m.url} className="grid gap-1.5 rounded-s border border-line bg-paper p-1.5">
              <div className="relative">
                {m.type === "photo"
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={m.url} alt={`Photo ${i + 1}`} className="aspect-[4/3] w-full rounded-s object-cover" />
                  : <video src={`${m.url}#t=0.1`} preload="metadata" muted playsInline aria-label={`Video, item ${i + 1}`} className="aspect-[4/3] w-full rounded-s bg-ink object-cover" />}
                <span className="absolute left-1 top-1 rounded-s bg-ink px-1.5 py-0.5 text-xs font-medium text-paper">{i + 1}. {m.type === "video" ? "Video" : m.url === media.find((x) => x.type === "photo")?.url ? "Cover photo" : "Photo"}</span>
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="flex gap-1">
                  <button type="button" aria-label={`Move item ${i + 1} earlier`} disabled={i === 0} onClick={() => move(i, -1)} className="grid size-9 place-items-center rounded-s border border-line-strong bg-sheet disabled:opacity-40">↑</button>
                  <button type="button" aria-label={`Move item ${i + 1} later`} disabled={i === media.length - 1} onClick={() => move(i, 1)} className="grid size-9 place-items-center rounded-s border border-line-strong bg-sheet disabled:opacity-40">↓</button>
                </span>
                <button type="button" aria-label={`Remove item ${i + 1}`} onClick={() => setMedia(media.filter((x) => x.url !== m.url))} className="min-h-9 rounded-s px-2 text-sm font-medium text-brick hover:bg-brick-soft">Remove</button>
              </div>
            </li>))}</ol>}
        </div>

        <div hidden={step !== 2} className="grid gap-4 md:grid-cols-2">
          {isNew && <p className="rounded-m border border-line bg-paper p-3 text-sm text-muted md:col-span-2"><b className="font-semibold text-ink">These can wait.</b> Leave the price or times empty and the property stays a draft, hidden from bidders.</p>}
          <Field label="Starting price (₹)" error={errors.base?.message} hint={moneyHint(base) ?? (locked ? "Cannot change after bidding has begun." : undefined)}>
            {(a) => <TextInput {...a} type="number" inputMode="numeric" min={1} step={1} disabled={locked} {...register("base", { valueAsNumber: true })} />}
          </Field>
          <Field label="Bid multiple (₹)" error={errors.step?.message} hint="Every bid must go up in this multiple.">
            {(a) => <TextInput {...a} type="number" inputMode="numeric" min={1} step={1} list="steps" disabled={locked} {...register("step", { valueAsNumber: true })} />}
          </Field>
          <datalist id="steps"><option value="50000" label="₹50,000" /><option value="100000" label="₹1,00,000" /></datalist>
          <Field label="Earnest money (EMD) (₹)" error={errors.emd?.message} hint={locked ? "Cannot change after bidding has begun." : "What each bidder deposits before bidding. Starts at 10% of the starting price."}>
            {(a) => <TextInput {...a} type="number" inputMode="numeric" min={1} step={1} disabled={locked} {...register("emd", { valueAsNumber: true, onChange: () => { emdAuto.current = false; } })} />}
          </Field>
          <div role="radiogroup" aria-label="Auto-extend by" className="grid content-start gap-1.5">
            <span className="text-sm font-medium">Auto-extend by</span>
            <div className="flex flex-wrap gap-2">{([[5, "5 minutes"], [10, "10 minutes"], [0, "No extension"]] as const).map(([v, l]) => (
              <button key={v} type="button" role="radio" aria-checked={extendMin === v} className={pill(extendMin === v)} onClick={() => setValue("extendMin", v)}>{l}</button>
            ))}</div>
            <span className="text-xs text-muted">Applies to bids in the last minutes, up to 30 minutes in total.</span>
          </div>
          <Field label="Bidding opens" error={errors.start?.message}>{(a) => <TextInput {...a} type="datetime-local" {...register("start")} />}</Field>
          <Field label="Bidding closes" error={errors.end?.message}>{(a) => <TextInput {...a} type="datetime-local" {...register("end")} />}</Field>
          {base >= 1 && <p className="rounded-m bg-leaf-soft p-3 text-sm md:col-span-2">Bids start at <b>{inr(base)}</b> and go up by <b>{inr(bidStep)}</b>. Each bidder deposits <b>{inr(emd)}</b> first.{start && end ? <> Bidding runs from <b>{when(ms(start))}</b> to <b>{when(ms(end))}</b>{extendMin ? `, and a late bid adds ${extendMin} minutes` : ""}.</> : " Set the times to publish."}</p>}
        </div>

        <div hidden={step !== 3} className="grid gap-4">
          <fieldset className="grid gap-3">
            <legend className="mb-1.5 text-sm font-medium">Who can see this listing</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {([["public", "Public", "Every verified bidder can see it and bid."], ["private", "Private", "Only the bidders you choose can see it and bid."]] as const).map(([v, title, text]) => (
                <label key={v} className="flex cursor-pointer items-start gap-3 rounded-m border border-line-strong bg-sheet p-3.5 has-[:checked]:border-ink has-[:checked]:ring-2 has-[:checked]:ring-line lg:p-4">
                  <input type="radio" value={v} className="mt-1 size-5 accent-[var(--cta)]" {...register("visibility")} />
                  <span><b className="block font-semibold">{title}</b><span className="text-sm text-muted">{text}</span></span>
                </label>
              ))}
            </div>
            {visibility === "private" && (
              <div className="rounded-m border border-line bg-paper p-3.5 lg:p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <b className="text-sm font-semibold">Choose bidders <span className="font-normal text-muted">({invited.length} selected)</span></b>
                  <Button size="sm" variant="secondary" onClick={() => setInvited(invited.length === bidders.length ? [] : bidders.map((p) => p.id))}>{invited.length === bidders.length ? "Clear all" : "Select all"}</Button>
                </div>
                <SearchBox value={pq} onChange={setPq} label="Search bidders" placeholder="Search bidders by name or username" className="mb-2" />
                <ul role="group" aria-label="Bidders" tabIndex={0} className="grid max-h-72 gap-1 overflow-y-auto sm:grid-cols-2">
                  {!shown.length && <li className="px-2 py-3 text-sm text-muted">No bidders match your search.</li>}
                  {shown.map((p) => (
                    <li key={p.id} className="flex items-center gap-1">
                      <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-s px-2 hover:bg-sheet">
                        <input type="checkbox" checked={invited.includes(p.id)} className="size-5 accent-[var(--cta)]" onChange={(e) => setInvited(e.target.checked ? [...invited, p.id] : invited.filter((x) => x !== p.id))} />
                        <span>{p.name} <span className="text-xs text-muted">{p.username}</span>{emds[p.id] && <span className="ml-1 text-xs font-medium text-leaf">EMD {inr(emds[p.id])} received</span>}</span>
                      </label>
                      {invited.includes(p.id) && <Button size="sm" variant="quiet" onClick={() => askEmd(p)}>{emds[p.id] ? "Edit EMD" : "Record EMD"}</Button>}
                    </li>
                  ))}
                </ul>
                {errors.invited?.message && <p role="alert" className="mt-2 text-xs font-medium text-brick">{errors.invited.message}</p>}
              </div>
            )}
          </fieldset>
          <section aria-label="Review" className="grid gap-2">
            <h3 className="font-sans text-sm font-semibold">Review</h3>
            {([
              [0, "Property", [watched.title || "No title yet", [type === "Plots" ? "Plot" : type, watched.city].filter(Boolean).join(", ")].join(" · ")],
              [1, "Photos", `${count("photo")} ${count("photo") === 1 ? "photo" : "photos"}${count("video") ? ", 1 video" : ""}`],
              [2, "Auction terms", base >= 1 ? `${inr(base)} start, ${inr(bidStep)} steps, EMD ${inr(emd)}${start && end ? `, ${when(ms(start))} to ${when(ms(end))}` : ", times not set"}` : "Not set yet (stays a draft)"],
            ] as const).map(([i, label, text]) => (
              <div key={label} className="flex items-start justify-between gap-3 rounded-m border border-line bg-paper p-3 text-sm">
                <span className="min-w-0"><b className="block font-semibold">{label}</b><span className="text-muted">{text}</span></span>
                <button type="button" onClick={() => go(i)} className="shrink-0 font-semibold text-live underline">Edit</button>
              </div>
            ))}
          </section>
        </div>

        {/* the main action stays on screen: Back | Save & next, or the final save */}
        <div className="sticky bottom-0 -mx-4 flex items-center gap-2 border-t border-line bg-sheet px-4 py-3 pb-[calc(.75rem+env(safe-area-inset-bottom))] md:static md:-mx-6 md:px-6 md:pb-3">
          {step > 0 ? <Button variant="secondary" onClick={() => go(step - 1)}>Back</Button> : <LinkButton href="/admin/listings" variant="secondary">Cancel</LinkButton>}
          {saved && <span role="status" className={cn("min-w-0 text-xs", saved === "no" ? "text-brick" : "text-muted")}>{saved === "yes" ? "Draft saved" : "Not saved yet: add the title, district, state and address"}</span>}
          {step < 3
            ? <Button className="ml-auto" disabled={saving || busy > 0} onClick={next}>{saving ? "Saving…" : isNew ? "Save & next" : "Next"}</Button>
            : <span className="ml-auto flex gap-2">
                {isNew && ready && <Button variant="secondary" disabled={saving} onClick={saveDraft}>Save as draft</Button>}
                <Button type="submit" disabled={isSubmitting || saving || busy > 0}>{isSubmitting || saving ? "Saving…" : !isNew ? "Save changes" : ready ? "Publish listing" : "Save as draft"}</Button>
              </span>}
        </div>
      </form>
      <Modal open={!!ask} onClose={() => setAsk(null)} title={`EMD from ${ask?.name ?? "bidder"}`}
        footer={<><Button variant="secondary" onClick={() => setAsk(null)}>Cancel</Button>{ask && emds[ask.id] && <Button variant="quiet" onClick={clearEmd}>Remove record</Button>}<Button onClick={saveEmd}>Record EMD</Button></>}>
        <Field label="EMD received from this bidder (₹)" error={amtErr} hint={emd >= 1 ? `The EMD for this listing is ${inr(emd)}.` : "Leave the EMD for later if nothing has been received yet."}>
          {(a) => <TextInput {...a} type="number" inputMode="numeric" min={1} step={1} value={amt} onChange={(e) => setAmt(e.target.value)} />}
        </Field>
      </Modal>
    </Panel>
  );
}
