import { describe, expect, it } from "vitest";
import { inr, inrShort, inrWords, left } from "@/lib/format";
import { bidProblem, extendedEnd, minNextBid } from "@/lib/auction";
import { NO_FILTERS, filtersFromQuery, filtersToQuery, matchesFilters } from "@/lib/public-filters";
import type { Lot } from "@/lib/types";
import { parseCsv, readSheetRows } from "@/lib/sheet-import";

const lot = { base: 1_000_000, step: 50_000, start: 0, end: 100 * 60_000, origEnd: 100 * 60_000, extendMin: 5 } as Lot;

describe("format", () => {
  it("groups rupees the Indian way", () => { expect(inr(13400000).replace(/\s/g, "")).toBe("₹1,34,00,000"); });
  it("shortens to lakh and crore", () => { expect(inrShort(13400000)).toBe("₹1.34 Cr"); expect(inrShort(4350000)).toBe("₹43.5 L"); });
  it("spells amounts out", () => { expect(inrWords(12500000)).toBe("one crore twenty-five lakh"); expect(inrWords(50000)).toBe("fifty thousand"); });
  it("formats the countdown", () => { expect(left(8 * 60_000 + 12_000)).toBe("8m 12s"); expect(left(26 * 3600_000)).toBe("1d 2h"); });
});

describe("bidding rules", () => {
  it("first bid is the base price, then one step more", () => { expect(minNextBid(lot, null)).toBe(1_000_000); expect(minNextBid(lot, 1_100_000)).toBe(1_150_000); });
  it("rejects a low bid with the new minimum", () => { expect(bidProblem(lot, 1_100_000, 1_100_000, 1)).toMatch(/minimum bid is now ₹11,50,000/); });
  it("rejects an amount off the step grid", () => { expect(bidProblem(lot, null, 1_020_000, 1)).toMatch(/multiples/); });
  it("accepts a jump of several steps", () => { expect(bidProblem(lot, 1_100_000, 1_300_000, 1)).toBeNull(); });
  it("rejects bids before open and after close", () => { expect(bidProblem(lot, null, 1_000_000, -1)).toMatch(/not opened/); expect(bidProblem(lot, null, 1_000_000, lot.end)).toMatch(/closed/); });
  it("extends the close for a late bid, but never past the 30 minute cap", () => {
    expect(extendedEnd(lot, lot.end - 10 * 60_000)).toBeNull();
    expect(extendedEnd(lot, lot.end - 60_000)).toBe(lot.end - 60_000 + 5 * 60_000);
    expect(extendedEnd({ ...lot, end: lot.origEnd + 29 * 60_000 }, lot.origEnd + 28 * 60_000)).toBe(lot.origEnd + 30 * 60_000);
  });
});

describe("browse links", () => {
  it("round-trips filters through a readable query", () => {
    const f = { ...NO_FILTERS, city: "Pune", type: "Apartment", bands: [3, 4], bidded: true, feats: ["Gym / sports hall", "24×7 security"] };
    expect(filtersToQuery(f)).toBe("city=Pune&type=Apartment&bands=3&bands=4&bidded=1&feats=Gym+%2F+sports+hall&feats=24%C3%977+security");
    expect(filtersFromQuery(filtersToQuery(f))).toEqual(f);
  });
  it("matches any of several area ranges, and reads an old single-area link", () => {
    const lot = (sq: number) => ({ facts: { "Carpet area": `${sq} sq ft` }, city: "Pune", type: "Apartment", base: 1, start: 0, end: 1e13, participants: 0, emd: 0, amenities: [] }) as never;
    const f = { ...NO_FILTERS, area: ["0-1000", "3000-1000000"] };
    expect([800, 1500, 3500].map((sq) => matchesFilters(lot(sq), f, 1))).toEqual([true, false, true]);
    expect(filtersFromQuery("?area=0-1000").area).toEqual(["0-1000"]);
  });
  it("filters bungalows by bedrooms", () => {
    const house = (cfg: string) => ({ facts: { Configuration: cfg }, title: "House", city: "Pune", type: "Independent bungalow", base: 1, start: 0, end: 1e13, participants: 0, emd: 0, amenities: [] }) as never;
    const f = { ...NO_FILTERS, type: "Independent bungalow", bhk: "3" };
    expect([house("3 BHK, 3 bath"), house("4 BHK, 4 bath")].map((l) => matchesFilters(l, f, 1))).toEqual([true, false]);
  });
  it("ignores unknown keys and bad budget bars", () => { expect(filtersFromQuery("?x=1&bands=99&bands=2&city=Goa")).toEqual({ ...NO_FILTERS, bands: [2], city: "Goa" }); });
});

describe("bulk upload sheet", () => {
  const head = ["Title *", "Property type *", "City *", "State *", "Address *", "Area (sq ft)", "Land type or amenities", "Starting price (₹)", "EMD (₹)", "Auction starts", "Auction ends", "Photo links"];
  it("reads a good row with everyday names, Indian number commas and day-first dates", () => {
    const { rows } = readSheetRows([head, ["2 BHK flat, Adyar", "Flat or apartment", "Chennai", "Tamil Nadu", "12, 2nd Street", "1,050", "gym / sports hall, Power backup", "98,00,000", "", "05-11-2026 10:00", "07-11-2026 17:00", "https://a.in/1.jpg, https://a.in/2.jpg"]]);
    expect(rows[0].problems).toEqual([]);
    expect(rows[0].value).toMatchObject({ type: "Apartment", area: "1050", amenities: ["Gym / sports hall", "Power backup"], base: 9800000, emd: null, photos: ["https://a.in/1.jpg", "https://a.in/2.jpg"] });
    expect(new Date(rows[0].value!.start as number).getDate()).toBe(5);
  });
  it("names every problem in a bad row, and skips empty rows", () => {
    const { rows } = readSheetRows([head, ["", "Castle", "", "TN", "x", "big", "", "abc", "", "31-02-2026", "", "http://a.in/1.jpg"], ["", "", "", "", "", "", "", "", "", "", "", ""]]);
    expect(rows).toHaveLength(1);
    expect(rows[0].value).toBeUndefined();
    expect(rows[0].problems.join(" ")).toMatch(/Title is empty.*not a property type.*City is empty.*Address.*Area.*whole rupees.*not a date.*https/);
  });
  it("refuses a sheet that is not the template", () => { expect(readSheetRows([["Name", "Phone"]]).error).toMatch(/not look like the listing template/); });
  it("reads quoted CSV", () => { expect(parseCsv(`a,"b, c","say ""hi"""
1,2,3`)).toEqual([["a", "b, c", "say \"hi\""], ["1", "2", "3"]]); });
});
