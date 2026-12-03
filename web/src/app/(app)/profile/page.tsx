"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Avatar } from "@/components/avatar";
import { Field, PasswordInput } from "@/components/forms";
import { useUi } from "@/components/providers";
import { setTheme, useThemeChoice, type ThemeChoice } from "@/components/theme-toggle";
import { Icon, type IconName } from "@/components/icons";
import { Modal } from "@/components/modal";
import { PushSwitch, pushLabel, pushOff, usePush } from "@/components/push";
import { Button, KpiRow, PageHeader, Panel, Stack } from "@/components/ui";
import { api } from "@/lib/api";
import { lotStatus } from "@/lib/auction";
import { useNow } from "@/lib/clock";
import { when } from "@/lib/format";
import { useLots, useMe } from "@/lib/queries";
import { squarePhoto } from "@/lib/image";
import { passwordSchema, type PasswordForm } from "@/lib/schemas";
import { ApiError } from "@/lib/types";

const THEMES: [ThemeChoice, string, string][] = [
  ["system", "Match my device", "Light or dark, following your device setting."],
  ["light", "Light", "Stone white with forest green."],
  ["dark", "Dark", "Midnight indigo with brass."],
];

export default function ProfilePage() {
  const { data: me } = useMe();
  const { data: lots } = useLots();
  const now = useNow();
  const theme = useThemeChoice();
  const fileRef = useRef<HTMLInputElement>(null);
  const [photoError, setPhotoError] = useState(""), [photoBusy, setPhotoBusy] = useState(false), [sheet, setSheet] = useState("");
  const push = usePush();
  const router = useRouter(), qc = useQueryClient(), { toast } = useUi();
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<PasswordForm>({ resolver: zodResolver(passwordSchema) });
  if (!me) return <div className="h-64 animate-pulse rounded-m border border-line bg-sheet" aria-label="Loading your profile" />;

  const submit = handleSubmit(async (v) => {
    try {
      await api("/me/password", { body: { current: v.current, next: v.next } });
      toast("Password changed. Your other devices have been signed out.", "ok");
      reset();
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors) for (const [k, m] of Object.entries(e.fieldErrors)) setError(k === "next" ? "next" : "current", { message: m });
      else toast("Could not change the password. Try again.", "bad");
    }
  });
  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(""); setPhotoBusy(true);
    try {
      await api("/me/avatar", { body: { image: await squarePhoto(file) } });
      await qc.invalidateQueries({ queryKey: ["me"] });
      toast("Photo updated.", "ok");
    } catch (e) { setPhotoError(e instanceof Error ? e.message : "Could not save the photo. Try again."); }
    finally { setPhotoBusy(false); if (fileRef.current) fileRef.current.value = ""; }
  };
  const removePhoto = async () => {
    setPhotoError("");
    await api("/me/avatar", { method: "DELETE" });
    await qc.invalidateQueries({ queryKey: ["me"] });
    toast("Photo removed.");
  };
  const logout = async () => { await pushOff(); await api("/logout", { method: "POST", body: {} }); qc.clear(); router.push("/login"); };

  const mine = (lots ?? []).filter((l) => l.myBid != null);
  const details: [string, string | undefined][] = [
    ["Name", me.name], ["Username", me.username], ["Account", me.role === "admin" ? "Admin" : "Verified bidder"],
    ["Email", me.email], ["Mobile", me.phone], ["City", me.city], [me.role === "admin" ? "Member since" : "Verified on", me.verifiedOn ? when(me.verifiedOn) : undefined],
  ];

  const kpis = me.role === "bidder" && lots && now > 0 && (
    <KpiRow items={[
      { value: mine.length, label: "Auctions bid on" },
      { value: mine.filter((l) => lotStatus(l, now) !== "ended" && l.leaderId === me.id).length, label: "Currently leading" },
      { value: mine.filter((l) => lotStatus(l, now) === "ended" && l.leaderId === me.id).length, label: "Won" },
    ]} />
  );
  const detailsBody = (<>
    <div className="mb-5 flex flex-wrap items-center gap-4">
      <Avatar name={me.name} src={me.avatar} className="size-20 text-xl" />
      <div className="grid gap-2">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" disabled={photoBusy} onClick={() => fileRef.current?.click()}>{photoBusy ? "Saving…" : me.avatar ? "Change photo" : "Upload photo"}</Button>
          {me.avatar && <Button variant="quiet" size="sm" disabled={photoBusy} onClick={removePhoto}>Remove photo</Button>}
        </div>
        <p className="text-xs text-muted">JPG, PNG or WebP, up to 5 MB. We crop it to a square.</p>
        {photoError && <p role="alert" className="text-xs font-medium text-brick">{photoError}</p>}
      </div>
    </div>
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
      {details.filter(([, v]) => v).map(([k, v]) => (<div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="min-w-0 break-words font-semibold">{v}</dd></div>))}
    </dl>
    <p className="mt-4 text-xs text-muted">These details were checked when you were verified, so they can only be changed by Assets eAuction.</p>
  </>);
  const verifyBody = (<>
    <ul className="grid gap-2 text-sm">
      {["Documents verified", "Identity and address checked"].map((t) => (
        <li key={t} className="flex items-center gap-2 text-leaf"><Icon name="check" className="size-4" /><span className="text-ink">{t}</span></li>
      ))}
    </ul>
    <p className="mt-4 text-xs text-muted">{me.verifiedOn ? `Verified on ${when(me.verifiedOn)}. ` : ""}Earnest money is paid per auction; see <Link href="/my-bids#emd">My bids, EMD</Link>. To change these details, contact Assets eAuction.</p>
  </>);
  const themeBody = (
    <fieldset>
      <legend className="sr-only">Colour theme</legend>
      <div className="grid gap-3">
        {THEMES.map(([v, title, text]) => (
          <label key={v} className="flex cursor-pointer items-start gap-3 rounded-m border border-line-strong bg-sheet p-4 has-[:checked]:border-ink has-[:checked]:ring-2 has-[:checked]:ring-line">
            <input type="radio" name="theme" value={v} checked={theme === v} onChange={() => setTheme(v)} className="mt-1 size-5 accent-[var(--cta)]" />
            <span><b className="block font-semibold">{title}</b><span className="text-sm text-muted">{text}</span></span>
          </label>
        ))}
      </div>
    </fieldset>
  );
  const pwBody = (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <Field label="Current password" error={errors.current?.message}>{(a) => <PasswordInput {...a} autoComplete="current-password" {...register("current")} />}</Field>
      <Field label="New password" error={errors.next?.message} hint="At least 8 characters, with a letter and a number.">{(a) => <PasswordInput {...a} autoComplete="new-password" {...register("next")} />}</Field>
      <Field label="Confirm new password" error={errors.confirm?.message}>{(a) => <PasswordInput {...a} autoComplete="new-password" {...register("confirm")} />}</Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving…" : "Change password"}</Button>
        <span className="text-xs text-muted">Your other devices will be signed out.</span>
      </div>
    </form>
  );
  // phones: one row per part, each opening a sheet
  type Part = [key: string, title: string, sub: string, icon: IconName, body: React.ReactNode];
  const rows: Part[] = [
    ["details", "Your details", "Photo, email, mobile and city", "user", detailsBody],
    ...(me.role === "bidder" ? [["verify", "Verification", "What was checked, and when", "shield", verifyBody] as Part] : []),
    ...(me.role === "bidder" ? [["alerts", "Notifications", pushLabel(push.state), "bell", <PushSwitch key="p" push={push} />] as Part] : []),
    ["password", "Change password", "Signs out your other devices", "edit", pwBody],
    ["theme", "Appearance", THEMES.find(([v]) => v === theme)?.[1] ?? "", theme === "dark" ? "moon" : "sun", themeBody],
  ];
  const cur = rows.find(([k]) => k === sheet);

  return (
    <Stack>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose a profile photo" className="sr-only" tabIndex={-1} onChange={(e) => pickPhoto(e.target.files?.[0])} />

      <div className="grid gap-4 lg:hidden">
        <div className="flex items-center gap-3">
          <Avatar name={me.name} src={me.avatar} className="size-14 text-lg" />
          <div className="min-w-0"><h1 className="truncate text-[20px]">{me.name}</h1><span className="text-sm text-muted">{me.role === "admin" ? "Admin" : "Verified bidder"} · {me.username}</span></div>
        </div>
        {kpis}
        <ul className="divide-y divide-line overflow-hidden rounded-[12px] border border-line bg-sheet">
          {rows.map(([k, title, sub, icon]) => (
            <li key={k}><button type="button" onClick={() => setSheet(k)} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left">
              <Icon name={icon} className="size-5 shrink-0 text-ink-2" /><span className="min-w-0 flex-1"><b className="block font-semibold">{title}</b><small className="block truncate text-xs text-muted">{sub}</small></span><Icon name="back" className="size-5 shrink-0 rotate-180 text-muted" />
            </button></li>
          ))}
          <li><button type="button" onClick={logout} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left font-semibold text-brick"><Icon name="x" className="size-5 shrink-0" />Log out</button></li>
        </ul>
        <Modal open={!!cur} onClose={() => setSheet("")} title={cur?.[1] ?? ""} place="bottom">{cur?.[4]}</Modal>
      </div>

      <div className="hidden lg:contents">
        <PageHeader title="Profile" description="Your details, appearance and password." action={<Button variant="secondary" onClick={logout}>Log out</Button>} />
        {kpis}
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <Panel title="Your details">{detailsBody}</Panel>
          <div className="grid gap-6">
            <Panel title="Appearance">{themeBody}</Panel>
            {me.role === "bidder" && <Panel title="Notifications"><PushSwitch push={push} /></Panel>}
            {me.role === "bidder" && <Panel title="Verification">{verifyBody}</Panel>}
          </div>
        </div>
        {/* the phone sheet holds the same form; mounting both at once would register its fields twice */}
        {sheet !== "password" && <Panel title="Change password" className="max-w-[560px]">{pwBody}</Panel>}
      </div>
    </Stack>
  );
}
