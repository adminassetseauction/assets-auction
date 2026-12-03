// How a payment was made, shared by the forms and the server. Used for every money movement the company records:
// earnest money received, earnest money refunded, the winner's deposit and the balance.
export const PAY_MODES = [["transfer", "Bank transfer (NEFT, RTGS, IMPS)"], ["upi", "UPI"], ["cheque", "Cheque or demand draft"], ["cash", "Cash"], ["other", "Other"]] as const;
export type PayMode = (typeof PAY_MODES)[number][0];

/** "Bank transfer", "Cash": the name without the bracket, for tables. */
export const modeLabel = (m?: string | null) => PAY_MODES.find(([k]) => k === m)?.[1].replace(/ \(.*\)/, "") ?? "";

/** What the reference field is called for each mode. Cash has no bank record, so a receipt number is optional. */
export const REF_LABEL: Record<PayMode, string> = { transfer: "Transaction ID (UTR)", upi: "UPI transaction ID", cheque: "Cheque or DD number", cash: "Receipt number (optional)", other: "Reference" };

/** Why this mode and reference cannot be recorded, or null. */
export function txnProblem(mode: string, ref: string): string | null {
  const r = ref.trim();
  if (!PAY_MODES.some(([k]) => k === mode)) return "Choose how it was paid.";
  if (mode === "cash") return r.length > 40 ? "Keep the receipt number under 40 characters." : null;
  if (mode === "transfer" || mode === "upi") return /^[A-Za-z0-9]{6,30}$/.test(r) ? null : "Enter the 6 to 30 character transaction ID, letters and numbers only.";
  return /^[A-Za-z0-9 \-/]{3,40}$/.test(r) ? null : "Enter the reference: 3 to 40 letters, numbers, spaces, - or /.";
}
