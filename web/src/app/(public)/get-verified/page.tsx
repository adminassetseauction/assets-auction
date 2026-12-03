"use client";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Field, TextInput } from "@/components/forms";
import { Logo } from "@/components/icons";
import { useUi } from "@/components/providers";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, Container, Panel } from "@/components/ui";
import { api } from "@/lib/api";
import { applySchema, type ApplyForm } from "@/lib/schemas";
import { ApiError } from "@/lib/types";

const STEPS = [
  "Send your details and documents below.",
  "We check your identity, address and bank account, then run a background check.",
  "We email your username and password.",
  "Pay earnest money (10%) on each property you want to bid on. It is refunded if you do not win.",
];

export default function GetVerified() {
  const { toast } = useUi();
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<ApplyForm>({ resolver: zodResolver(applySchema) });
  const submit = handleSubmit(async (v) => {
    try {
      await api("/applications", { body: { name: v.name, phone: v.phone, email: v.email, city: v.city } });
      toast("Received. We will email you within 4 working days.", "ok");
      reset();
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors) for (const [k, m] of Object.entries(e.fieldErrors)) setError(k as keyof ApplyForm, { message: m });
      else toast("Could not send. Try again.", "bad");
    }
  });
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-sheet">
        <Container className="flex min-h-14 items-center justify-between lg:min-h-16">
          <Link href="/login" translate="no" className="flex items-center gap-2 font-display text-base font-semibold no-underline lg:gap-2.5 lg:text-lg"><Logo className="h-6 w-auto lg:h-8" />Assets eAuction</Link>
          <span className="flex items-center gap-1"><ThemeToggle /></span>
        </Container>
      </header>
      <main className="py-5 lg:py-8">
        <Container className="grid max-w-[760px] gap-4 lg:gap-6">
          <p className="text-sm text-muted"><Link href="/login" className="text-muted">Log in</Link> / Get verified</p>
          <div><h1 className="text-[20px] lg:text-3xl">Get verified to bid</h1><p className="mt-1.5 text-sm text-muted lg:text-base">Everyone on Assets eAuction is checked before they get a login. This takes 2 to 4 working days.</p></div>
          <Panel title="How it works"><ol className="grid list-decimal gap-1.5 pl-5">{STEPS.map((s) => <li key={s}>{s}</li>)}</ol></Panel>
          <Panel title="Your details">
            <form onSubmit={submit} noValidate className="grid gap-4 md:grid-cols-2">
              <Field label="Full name" error={errors.name?.message}>{(a) => <TextInput {...a} autoComplete="name" {...register("name")} />}</Field>
              <Field label="City" error={errors.city?.message}>{(a) => <TextInput {...a} {...register("city")} />}</Field>
              <Field label="Mobile number" error={errors.phone?.message}>{(a) => <TextInput {...a} type="tel" autoComplete="tel" {...register("phone")} />}</Field>
              <Field label="Email" error={errors.email?.message}>{(a) => <TextInput {...a} type="email" autoComplete="email" {...register("email")} />}</Field>
              <Field label="PAN" error={errors.pan?.message}>{(a) => <TextInput {...a} autoCapitalize="characters" {...register("pan")} />}</Field>
              <Field label="Aadhaar (last 4 digits)" error={errors.aadhaar?.message}>{(a) => <TextInput {...a} inputMode="numeric" maxLength={4} {...register("aadhaar")} />}</Field>
              <Field className="md:col-span-2" label="Address proof" error={errors.proof?.message as string | undefined} hint="Utility bill, passport or bank statement from the last 3 months.">{(a) => <TextInput {...a} type="file" {...register("proof")} />}</Field>
              <div className="md:col-span-2"><Check error={errors.consent?.message} {...register("consent")}>I agree to a background check, to the <Link href="/terms#auction-terms" target="_blank">Auction Terms</Link> and <Link href="/terms" target="_blank">Terms of Use</Link>, and to my details being used as set out in the <Link href="/privacy" target="_blank">Privacy Notice</Link>.</Check></div>
              <div className="md:col-span-2"><Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Sending…" : "Send for verification"}</Button></div>
            </form>
          </Panel>
        </Container>
      </main>
    </div>
  );
}
