import type { EnquiryDetails } from "./types";

/** The details a seller filled in, as label and value pairs, leaving out what they skipped. */
export function enquiryLines(d: EnquiryDetails): [string, string][] {
  const rows: [string, string | undefined][] = [
    ["Type", d.type], ["Bedrooms", d.bhk ? `${d.bhk} BHK` : ""], ["Area", d.area ? `${Number(d.area).toLocaleString("en-IN")} sq ft` : ""],
    ["Shastra", d.shastra], ["Age", d.age], ["Availability", d.availability], ["Legal", d.legal], ["Features", d.features?.join(", ")],
  ];
  return rows.filter((r): r is [string, string] => !!r[1]);
}
