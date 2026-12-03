"use client";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { useId, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { BUDGET_BARS, BY_TYPE, type PublicFilters } from "@/lib/public-filters";
import { ApiError, PROPERTY_TYPES, type User } from "@/lib/types";
import { Modal } from "./modal";
import { ICONS } from "./filter-panel";
import { TYPE_EN } from "./lang-toggle";
import { useUi } from "./providers";
import { Button, buttonClass, cn } from "./ui";

const EMPTY = { who: "owner", company: "", type: "", name: "", phone: "", city: "" };
// everyday names for the property types, for people who would not say "Plots" or "Independent bungalow"
const TYPE_NAME: Record<string, string> = { Plots: "Plot or land", Apartment: "Flat or apartment", ...TYPE_EN };

/** A text box with its label always shown above it (a placeholder alone disappears while typing), at 16px so phones do not zoom in. */
function Field({ id, label, error, prefix, ...rest }: { id: string; label: string; error?: string; prefix?: ReactNode } & React.ComponentProps<"input">) {
  return (
    <div className="grid content-start gap-1">
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      <div className={cn("flex min-h-11 items-center rounded-[10px] border bg-paper px-3.5 focus-within:border-ink focus-within:ring-3 focus-within:ring-line", error ? "border-brick" : "border-line-strong")}>
        {prefix && <span className="mr-2 text-sm text-muted">{prefix}</span>}
        <input id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none" {...rest} />
      </div>
      {error && <span id={`${id}-err`} className="text-xs font-medium text-brick">{error}</span>}
    </div>
  );
}

/** Big tap-to-choose tiles, one answer only. */
function Choice({ id, label, value, options, onPick, error }: { id: string; label: string; value: string; options: [string, ReactNode][]; onPick: (v: string) => void; error?: string }) {
  return (
    <div role="radiogroup" aria-labelledby={`${id}-label`} aria-describedby={error ? `${id}-err` : undefined} className="grid gap-1">
      <span id={`${id}-label`} className="text-sm font-semibold">{label}</span>
      <div className="grid grid-cols-2 gap-2">{options.map(([v, l], i) => (
        <button key={v} id={i ? undefined : id} type="button" role="radio" aria-checked={value === v} onClick={() => onPick(v)}
          className={cn("flex min-h-11 items-center gap-2 rounded-[10px] border-[1.5px] px-2.5 py-1.5 text-left text-sm font-semibold leading-snug", value === v ? "border-live bg-leaf-soft text-live" : error ? "border-brick" : "border-line")}>{l}</button>
      ))}</div>
      {error && <span id={`${id}-err`} className="text-xs font-medium text-brick">{error}</span>}
    </div>
  );
}

/**
 * The landing page's "Sell" form, kept simple for anyone: who is selling (and the company, for a builder), the kind of property, name,
 * mobile and city. Labels stay on screen, choices are big tiles, and every mistake is shown at once in plain words before sending.
 * The team calls back for the property details.
 */
export function SellFlow() {
  const { toast } = useUi();
  const [c, setC] = useState(EMPTY);
  const [err, setErr] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  const set = (p: Partial<typeof EMPTY>) => { setC((o) => ({ ...o, ...p })); setErr((o) => { const n = { ...o }; for (const k of Object.keys(p)) delete n[k === "type" ? "property" : k]; return n; }); };
  const phone = c.phone.replace(/\D/g, "").slice(-10); // spaces, dashes and a typed 91 are all fine

  async function submit(e: { preventDefault: () => void }) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (c.who === "developer" && !c.company.trim()) found.company = "Please enter the company name.";
    if (!c.type) found.property = "Please choose the kind of property.";
    if (!c.name.trim()) found.name = "Please enter your name.";
    if (!/^[6-9]\d{9}$/.test(phone)) found.phone = "Please enter your 10-digit mobile number.";
    if (!c.city.trim()) found.city = "Please enter your city.";
    setErr(found);
    const first = ["company", "property", "name", "phone", "city"].find((k) => found[k]);
    if (first) return document.getElementById(first === "property" ? "sell-type" : `sell-${first}`)?.focus();
    setBusy(true);
    try {
      await api("/enquiries", { body: { name: c.name, company: c.who === "developer" ? c.company : "", phone, city: c.city, sellerType: c.who, property: c.type } });
      setDone(true); toast("Received. The team will call you soon.", "ok");
    } catch (x) {
      if (x instanceof ApiError && x.fieldErrors) setErr(x.fieldErrors);
      else toast(x instanceof Error ? x.message : "Could not send. Please try again.", "bad");
    }
    setBusy(false);
  }

  if (done) {
    return (
      <div className="grid gap-2 rounded-m border border-line bg-leaf-soft p-4">
        <h2 className="text-xl">Thank you</h2>
        <p className="text-muted">We have your details. Our team will call you on +91 {phone} to talk about your property.</p>
        <button type="button" onClick={() => { setDone(false); setC(EMPTY); }} className="w-max text-sm font-semibold underline">Sell another property</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-3.5">
      <div className="grid gap-2.5">
        <Choice id="sell-who" label="Who is selling?" value={c.who} onPick={(v) => set({ who: v })} options={[["owner", "I'm the owner"], ["developer", "A company or builder"]]} />
        {c.who === "developer" && <Field id="sell-company" label="Company name" value={c.company} onChange={(e) => set({ company: e.target.value })} error={err.company} autoComplete="organization" />}
      </div>
      <Choice id="sell-type" label="What are you selling?" value={c.type} onPick={(v) => set({ type: v })} error={err.property}
        options={PROPERTY_TYPES.map((t) => [t, <><svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0 fill-none stroke-current" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[t]} /></svg>{TYPE_NAME[t]}</>])} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field id="sell-name" label="Your name" value={c.name} onChange={(e) => set({ name: e.target.value })} error={err.name} autoComplete="name" />
        <Field id="sell-phone" label="Mobile number" prefix="+91" value={c.phone} onChange={(e) => set({ phone: e.target.value })} error={err.phone} type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={14} />
        <Field id="sell-city" label="City" value={c.city} onChange={(e) => set({ city: e.target.value })} error={err.city} autoComplete="address-level2" />
      </div>
      <button type="submit" disabled={busy} className={cn(buttonClass("primary", "md"), "w-full justify-self-center sm:w-max")}>{busy ? "Sending…" : "Call me back"}</button>
      <p className="text-center text-xs text-muted">No account needed. We use your number only to call you about this property (<Link href="/privacy" target="_blank">Privacy Notice</Link>).</p>
    </form>
  );
}

/**
 * For a buyer who found nothing that fits, kept short: name, mobile, city, then the kind of property and a budget.
 * Starts from the filters they were browsing with (bedrooms too, though not asked). Goes to the same enquiries list as sellers, marked "buyer".
 */
export function BuyFlow({ f, onDone }: { f?: Partial<PublicFilters>; onDone?: () => void }) {
  const { toast } = useUi();
  const id = useId(); // the page can hold two of these (the one at the bottom and the pop-up), so ids must not repeat
  const me = useQueryClient().getQueryData<User>(["me"]); // signed-in bidders start with their own details; never fetched here, since a 401 on a public page sends people to the login
  const start = { name: me?.name ?? "", phone: me?.phone ?? "", city: f?.city || me?.city || "", type: f?.type ?? "", budget: !f?.bands?.length ? "" : f.bands.length === 1 ? BUDGET_BARS[f.bands[0]] : `${BUDGET_BARS[Math.min(...f.bands)]} to ${BUDGET_BARS[Math.max(...f.bands)]}` };
  const [c, setC] = useState(start);
  const [err, setErr] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  const set = (p: Partial<typeof start>) => { setC((o) => ({ ...o, ...p })); setErr((o) => { const n = { ...o }; for (const k of Object.keys(p)) delete n[k]; return n; }); };
  const phone = c.phone.replace(/\D/g, "").slice(-10);
  const bhk = f?.bhk && BY_TYPE[c.type]?.bhk ? f.bhk : "";
  const want = [bhk && `${bhk} BHK`, TYPE_NAME[c.type] ?? c.type].filter(Boolean).join(" ");

  async function submit(e: { preventDefault: () => void }) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!c.name.trim()) found.name = "Please enter your name.";
    if (!/^[6-9]\d{9}$/.test(phone)) found.phone = "Please enter your 10-digit mobile number.";
    if (!c.city.trim()) found.city = "Please enter the city you want.";
    if (!c.type) found.type = "Please choose the kind of property.";
    setErr(found);
    const first = ["name", "phone", "city", "type"].find((k) => found[k]);
    if (first) return document.getElementById(`${id}${first}`)?.focus();
    setBusy(true);
    try {
      await api("/enquiries", { body: { sellerType: "buyer", name: c.name, phone, city: c.city, expectedPrice: c.budget, property: want, details: { type: c.type, bhk } } });
      setDone(true); toast("Received. We will call you when something fits.", "ok");
    } catch (x) {
      if (x instanceof ApiError && x.fieldErrors) setErr(x.fieldErrors);
      else toast(x instanceof Error ? x.message : "Could not send. Please try again.", "bad");
    }
    setBusy(false);
  }

  if (done) {
    return (
      <div className="grid gap-2 rounded-m border border-line bg-leaf-soft p-4">
        <h2 className="text-xl">Thank you</h2>
        <p className="text-muted">We are looking for {want.toLowerCase()} in {c.city}{c.budget ? ` around ${c.budget}` : ""}. Our team will call you on +91 {phone} when a property fits.</p>
        {onDone && <Button variant="secondary" className="w-max" onClick={onDone}>Close</Button>}
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-3.5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field id={`${id}name`} label="Your name" value={c.name} onChange={(e) => set({ name: e.target.value })} error={err.name} autoComplete="name" />
        <Field id={`${id}phone`} label="Mobile number" prefix="+91" value={c.phone} onChange={(e) => set({ phone: e.target.value })} error={err.phone} type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={14} />
        <Field id={`${id}city`} label="City you want" value={c.city} onChange={(e) => set({ city: e.target.value })} error={err.city} autoComplete="address-level2" />
      </div>
      <Choice id={`${id}type`} label="What are you looking for?" value={c.type} onPick={(v) => set({ type: v })}
        error={err.type} options={[...PROPERTY_TYPES.map((t): [string, ReactNode] => [t, <><svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0 fill-none stroke-current" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[t]} /></svg>{TYPE_NAME[t]}</>])]} />
      <div className="grid gap-1">
        <label htmlFor={`${id}budget`} className="text-sm font-semibold">Budget</label>
        <select id={`${id}budget`} value={c.budget} onChange={(e) => set({ budget: e.target.value })} className="min-h-11 rounded-[10px] border border-line-strong bg-paper px-3 text-base">
          <option value="">Any budget</option>{[...(BUDGET_BARS.includes(start.budget) || !start.budget ? [] : [start.budget]), ...BUDGET_BARS].map((b) => <option key={b}>{b}</option>)}
        </select>
      </div>
      <button type="submit" disabled={busy} className={cn(buttonClass("primary", "md"), "w-full justify-self-center sm:w-max")}>{busy ? "Sending…" : "Send my requirement"}</button>
      <p className="text-center text-xs text-muted">No account needed. We use your number only to call you about properties that fit (<Link href="/privacy" target="_blank">Privacy Notice</Link>).</p>
    </form>
  );
}

/** "Can't find it? Tell us" button that opens BuyFlow, prefilled from the filters in use. */
export function BuyRequest({ f, link, className, label = "Tell us what you want" }: { f?: Partial<PublicFilters>; link?: boolean; className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {link ? <button type="button" className="font-semibold text-live underline" onClick={() => setOpen(true)}>{label}</button>
        : <Button variant="primary" className={className} onClick={() => setOpen(true)}>{label}</Button>}
      <Modal open={open} onClose={() => setOpen(false)} title="Tell us what you are looking for" wide>
        {open && <BuyFlow f={f} onDone={() => setOpen(false)} />}
      </Modal>
    </>
  );
}
