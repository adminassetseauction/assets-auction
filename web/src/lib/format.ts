const inrFmt = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

/** ₹1,34,00,000 */
export const inr = (n: number | null | undefined) => (n == null ? "—" : inrFmt.format(n));

/** ₹1.34 Cr, ₹43.5 L, or the full amount below a lakh. */
export function inrShort(n: number): string {
  if (n >= 1e7) return `₹${+(n / 1e7).toFixed(2)} Cr`;
  if (n >= 1e5) return `₹${+(n / 1e5).toFixed(2)} L`;
  return inr(n);
}

const ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

/** 12500000 -> "one crore twenty-five lakh" */
export function inrWords(n: number): string {
  n = Math.round(n);
  if (n <= 0) return "";
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : "");
  const out: string[] = [];
  for (const [v, name] of [[1e7, "crore"], [1e5, "lakh"], [1e3, "thousand"], [100, "hundred"]] as const) {
    const q = Math.floor(n / v);
    if (q) { out.push(`${inrWords(q)} ${name}`); n %= v; }
  }
  if (n) out.push(inrWords(n));
  return out.join(" ");
}

/** 1d 4h, 2h 05m, 8m 12s */
export function left(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}m ${String(s % 60).padStart(2, "0")}s`;
}

export const when = (ms: number) =>
  new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export const clockTime = (ms: number) =>
  new Date(ms).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", second: "2-digit" });
