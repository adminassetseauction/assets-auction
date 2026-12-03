"use client";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Field, PasswordInput, TextInput } from "@/components/forms";
import { Logo } from "@/components/icons";
import { LoginScene } from "@/components/login-scene";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, cn } from "@/components/ui";
import { api } from "@/lib/api";
import { loginSchema, type LoginForm } from "@/lib/schemas";

type Tab = "bidder" | "seller" | "admin";
const TABS: { key: Tab; label: string; title: string; text: string }[] = [
  { key: "bidder", label: "Bidder", title: "Welcome back", text: "Log in to bid, watch auctions and track your earnest money." },
  { key: "seller", label: "Seller", title: "Your property, your reserve", text: "Track your listings and watch the bids come in." },
  { key: "admin", label: "Admin", title: "Team sign-in", text: "Verify bidders, post listings and run every auction." },
];

export default function LoginPage() {
  const { register, handleSubmit, setFocus, resetField, formState: { errors, isSubmitting } } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });
  const [failed, setFailed] = useState("");
  const [tab, setTab] = useState<Tab>("bidder");
  const cur = TABS.find((t) => t.key === tab)!;

  const pick = (t: Tab) => { setTab(t); setFailed(""); };
  const arrows = (e: React.KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.key === tab), d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    const next = TABS[(i + d + TABS.length) % TABS.length].key;
    pick(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  const onSubmit = async (v: LoginForm) => {
    setFailed("");
    try {
      await api("/login", { body: { ...v, as: tab } });
      const next = new URLSearchParams(location.search).get("next");
      // Only follow same-site paths. Anything else goes to the role's home page.
      window.location.assign(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
    } catch (e) {
      setFailed(e instanceof Error ? e.message : "Something went wrong. Try again.");
      resetField("password"); setFocus("username");
    }
  };

  return (
    <div className="relative min-h-dvh overflow-x-hidden" style={{ background: "radial-gradient(900px 420px at 50% -80px, var(--glow) 0, transparent 70%), var(--paper)" }}>
      <LoginScene />
      <header className="absolute inset-x-0 top-0 z-20 flex h-14 items-center justify-between px-4 md:px-6 lg:h-auto lg:py-4">
        <Link href="/" translate="no" className="flex items-center gap-2 whitespace-nowrap font-display text-base font-semibold no-underline lg:gap-2.5 lg:text-xl"><Logo className="h-6 w-auto lg:h-8" />Assets eAuction</Link>
        <div className="flex items-center gap-2">
          <Link href="/" className="hidden rounded-full border border-line px-3.5 py-1.5 text-sm font-semibold text-ink-2 no-underline lg:inline-block">← Back to site</Link>{/* phones use the tab bar's Home */}
          <ThemeToggle />
        </div>
      </header>

      <main className="relative z-10 grid min-h-dvh place-items-center px-4 pb-24 pt-16 lg:pb-28 lg:pt-24">
        <section aria-labelledby="login-title" className="grid w-full max-w-[440px] gap-4 rounded-[16px] border border-line bg-sheet p-4 shadow-pop sm:p-7 lg:gap-5">
          <div role="tablist" aria-label="I am a" onKeyDown={arrows} className="grid grid-cols-3 gap-1 rounded-m border border-line bg-paper p-1">
            {TABS.map((t) => (
              <button key={t.key} id={`tab-${t.key}`} role="tab" type="button" aria-selected={tab === t.key} aria-controls="login-panel" tabIndex={tab === t.key ? 0 : -1} onClick={() => pick(t.key)}
                className={cn("min-h-9 rounded-s text-sm font-semibold transition-colors lg:min-h-10", tab === t.key ? "bg-ink text-on-ink" : "text-ink-2 hover:text-ink")}>{t.label}</button>
            ))}
          </div>
          <div id="login-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="grid gap-4 lg:gap-5">
            <div className="grid gap-1"><h1 key={tab} id="login-title" className="text-[20px] lg:text-3xl">{cur.title}</h1><p key={`${tab}-text`} className="text-sm text-muted lg:text-base">{cur.text}</p></div>

            {tab === "seller" ? (
              <div className="grid gap-2 rounded-m bg-leaf-soft p-3.5 text-sm lg:p-4 lg:text-base">
                <b>Seller sign-in opens soon</b>
                <p className="text-sm">For now, send us your property details. The Assets eAuction team will list it for you and keep you updated.</p>
                <Link href="/?goal=sell" className="font-semibold text-ink">Send a seller enquiry →</Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
                {failed && <div role="alert" className="rounded-m bg-brick-soft px-4 py-3 text-sm text-brick">{failed}</div>}
                <Field label="Username" error={errors.username?.message}>{(a) => <TextInput {...a} autoComplete="username" autoFocus {...register("username")} />}</Field>
                <Field label="Password" error={errors.password?.message}>{(a) => <PasswordInput {...a} autoComplete="current-password" {...register("password")} />}</Field>
                <Button type="submit" size="lg" block disabled={isSubmitting}><span key={`${tab}|${isSubmitting}`}>{isSubmitting ? "Logging in…" : `Log in as ${tab}`}</span></Button>
              </form>
            )}

            <div className="grid gap-1 text-center text-sm text-muted">
              {tab === "bidder" && <><span>Not verified yet? <Link href="/get-verified" className="font-semibold text-ink">Get verified</Link></span><span>Forgot your password? Contact the Assets eAuction team.</span></>}
              {tab === "seller" && <span>Have a property to sell? <Link href="/?goal=sell" className="font-semibold text-ink">Send an enquiry</Link></span>}
              {tab === "admin" && <span>This sign-in is for the Assets eAuction team only.</span>}
              <span className="mt-1 text-xs">By logging in you accept the <Link href="/terms" className="text-ink">Terms of Use</Link>, <Link href="/terms#auction-terms" className="text-ink">Auction Terms</Link> and <Link href="/privacy" className="text-ink">Privacy Notice</Link>.</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
