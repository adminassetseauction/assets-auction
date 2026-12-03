import { z } from "zod";
import { FACT_OPTIONS, PROPERTY_TYPES } from "./types";

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Enter your username."),
  password: z.string().min(1, "Enter your password."),
});
export type LoginForm = z.infer<typeof loginSchema>;

export const applySchema = z.object({
  name: z.string().trim().min(2, "Enter your full name."),
  phone: z.string().regex(/^(\+91[ -]?)?[6-9]\d{9}$/, "Enter a 10 digit mobile number."),
  email: z.email("Enter a valid email address."),
  city: z.string().trim().min(2, "Enter your city."),
  pan: z.string().regex(/^[A-Za-z]{5}\d{4}[A-Za-z]$/, "PAN is 10 characters, like ABCDE1234F."),
  aadhaar: z.string().regex(/^\d{4}$/, "Enter the last 4 digits of your Aadhaar."),
  proof: z.custom<FileList>((v) => v instanceof FileList && v.length > 0, "Attach a document as address proof."),
  consent: z.literal(true, { message: "You need to agree to continue." }),
});
export type ApplyForm = z.infer<typeof applySchema>;

/** What the company needs to start verifying someone it has been introduced to. */
export const applicantSchema = z.object({
  name: z.string().trim().min(2, "Enter the full name."),
  phone: z.string().regex(/^(\+91[ -]?)?[6-9]\d{9}$/, "Enter a 10 digit mobile number."),
  email: z.email("Enter a valid email address."),
  city: z.string().trim().min(2, "Enter the city."),
  address: z.string().trim().min(5, "Enter the full address."),
});
export type ApplicantForm = z.infer<typeof applicantSchema>;

/** At least 8 characters with a letter and a number. */
export const passwordRule = z.string().min(8, "Use at least 8 characters.").regex(/[A-Za-z]/, "Include at least one letter.").regex(/\d/, "Include at least one number.");

export const passwordSchema = z.object({
  current: z.string().min(1, "Enter your current password."),
  next: passwordRule,
  confirm: z.string().min(1, "Type the new password again."),
}).refine((v) => v.next === v.confirm, { path: ["confirm"], message: "The two passwords do not match." });
export type PasswordForm = z.infer<typeof passwordSchema>;

export const utrSchema = z.object({
  amount: z.number({ error: "Enter the amount you transferred." }).int("Enter whole rupees.").min(1, "Enter the amount you transferred."),
  utr: z.string().trim().regex(/^[A-Za-z0-9]{12,30}$/, "Enter the 12 to 30 character UTR number from your bank transfer.") });

/** Property form. Money is typed in rupees; times come from datetime-local inputs. */
export const lotSchema = z.object({
  title: z.string().trim().min(3, "Enter a title for the listing."),
  type: z.enum(PROPERTY_TYPES),
  city: z.string().trim().min(2, "Enter the district."),
  state: z.string().trim().min(2, "Enter the state."),
  locality: z.string().trim(),
  address: z.string().trim().min(5, "Enter the full address."),
  mapUrl: z.string().trim().max(500).refine((u) => !u || /^https:\/\/\S+$/.test(u), "Enter a link starting with https://, or leave it empty."),
  description: z.string().trim(),
  base: z.number({ error: "Enter a starting price." }).int("Enter whole rupees.").min(1, "Enter a starting price of at least 1 rupee."),
  step: z.number({ error: "Enter a bid multiple." }).int("Enter whole rupees.").min(1, "Enter a bid multiple."),
  emd: z.number({ error: "Enter the earnest money." }).int("Enter whole rupees.").min(1, "Enter earnest money of at least 1 rupee."),
  extendMin: z.number().int().min(0).max(30),
  start: z.string().min(1, "Choose when bidding opens."),
  end: z.string().min(1, "Choose when bidding closes."),
  inspection: z.string().trim(),
  shastra: z.enum([...FACT_OPTIONS.Shastra, ""]), age: z.enum([...FACT_OPTIONS.Age, ""]), availability: z.enum([...FACT_OPTIONS.Availability, ""]), legal: z.enum([...FACT_OPTIONS.Legal, ""]),
  area: z.string().trim().regex(/^\d*$/, "Enter the area in whole square feet."),
  amenities: z.array(z.string()),
  visibility: z.enum(["public", "private"]),
  invited: z.array(z.string()),
  media: z.array(z.object({ type: z.enum(["photo", "video"]), url: z.string() })),
}).refine((v) => !(v.emd > v.base), { path: ["emd"], message: "Earnest money cannot be more than the starting price." }).refine((v) => v.visibility === "public" || v.invited.length > 0, { path: ["invited"], message: "Choose at least one bidder for a private listing." }).refine((v) => !v.start || !v.end || new Date(v.end) > new Date(v.start), { path: ["end"], message: "Closing time must be after the opening time." });
export type LotForm = z.infer<typeof lotSchema>;
