import type { Sql } from "postgres";
import type { Bid, EmdState, Lot } from "@/lib/types";
import { insertDemoLots } from "./demo";
import { hashPassword } from "./password";

const MIN = 60_000, HR = 3_600_000, DAY = 86_400_000;
// deterministic random so the seeded bid history is the same every time
function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Contact details for the demo accounts. Also applied to a database saved before these existed.
const ADDRESS: Record<string, string> = {
  "A-1": "360watts, 4th Floor, Olympia Tech Park, Guindy, Chennai 600032", "B-1024": "12, Lake View Road, Velachery, Chennai 600042",
  "B-1031": "Flat 5B, Jubilee Heights, Road No. 36, Jubilee Hills, Hyderabad 500033", "B-1007": "88, Race Course Road, Coimbatore 641018",
  "B-1052": "Door 24/1180, Panampilly Nagar, Kochi 682036", "B-1013": "7-1-214, Ameerpet Main Road, Hyderabad 500016",
  "B-1046": "Plot 41, Madhapur Phase 2, Hyderabad 500081", "B-1019": "3, Second Cross Street, Adyar, Chennai 600020",
  "B-1060": "No. 18, 5th Main, Indiranagar, Bengaluru 560038", "B-1038": "9-4-61, Banjara Hills Road No. 12, Hyderabad 500034",
};
const CONTACT: Record<string, [string, string, string]> = {
  "A-1": ["admin@360watts.example", "+91 44000 00360", "Chennai"], "B-1024": ["priya.raman@example.in", "+91 98000 04410", "Chennai"],
  "B-1031": ["arjun.mehta@example.in", "+91 99000 02087", "Hyderabad"], "B-1007": ["kavitha.s@example.in", "+91 98000 01175", "Coimbatore"],
  "B-1052": ["rahul.nair@example.in", "+91 94000 06630", "Kochi"], "B-1013": ["fatima.sheikh@example.in", "+91 90000 03319", "Hyderabad"],
  "B-1046": ["venkat.rao@example.in", "+91 97000 08842", "Hyderabad"], "B-1019": ["deepa.iyer@example.in", "+91 98000 05521", "Chennai"],
  "B-1060": ["sanjay.gupta@example.in", "+91 99000 07704", "Bengaluru"], "B-1038": ["ananya.reddy@example.in", "+91 93000 09016", "Hyderabad"],
};
const STATE: Record<string, string> = { Chennai: "Tamil Nadu", Coimbatore: "Tamil Nadu", Hyderabad: "Telangana", Kochi: "Kerala" };



/** Demo data with times relative to now. Called on an empty database when ALLOW_DEMO_RESET=1, and by /api/dev/reset. */
export async function seedDemo(q: Sql) {
  const T0 = Date.now(), pw = await hashPassword("demo1234");
  const u = (id: string, name: string, username: string, role: "admin" | "bidder", verifiedDays: number) => {
    const [email, phone, city] = CONTACT[id];
    return { id, name, username, password: pw, role, active: true, verified_on: T0 - verifiedDays * DAY, email, phone, city, address: ADDRESS[id] };
  };
  const users = [
    u("A-1", "360watts", "admin", "admin", 400), u("B-1024", "Priya Raman", "bidder1024", "bidder", 21), u("B-1031", "Arjun Mehta", "bidder1031", "bidder", 60),
    u("B-1007", "Kavitha Sundaram", "bidder1007", "bidder", 90), u("B-1052", "Rahul Nair", "bidder1052", "bidder", 45), u("B-1013", "Fatima Sheikh", "bidder1013", "bidder", 70),
    u("B-1046", "Venkat Rao", "bidder1046", "bidder", 33), u("B-1019", "Deepa Iyer", "bidder1019", "bidder", 12), u("B-1060", "Sanjay Gupta", "bidder1060", "bidder", 8),
    u("B-1038", "Ananya Reddy", "bidder1038", "bidder", 5),
  ];
  const ME = "B-1024";
  const bidders = users.filter((x) => x.role === "bidder").map((x) => ({ id: x.id, name: x.name }));

  const mk = (l: Omit<Lot, "state" | "origEnd" | "mapUrl" | "extendMin" | "visibility" | "invited" | "draft" | "announced" | "demo" | "hidden"> & { extendMin?: number; visibility?: Lot["visibility"]; invited?: string[] }): Lot => ({ mapUrl: "", state: STATE[l.city] ?? "", extendMin: 5, visibility: "public", invited: [], draft: false, announced: false, demo: true, hidden: false, ...l, origEnd: l.end });
  const lots: Lot[] = [
    mk({ id: 101, media: [{ type: "photo", url: "/demo/p3.jpg" }, { type: "photo", url: "/demo/p6.jpg" }], art: "tower", type: "Apartment", title: "3 BHK apartment, Sterling Heights", city: "Chennai", locality: "Velachery",
      address: "Flat 7B, Sterling Heights, 100 Feet Road, Velachery, Chennai 600042",
      facts: { "Carpet area": "1,640 sq ft", Configuration: "3 BHK, 3 bath", Floor: "7th of 14", Facing: "East", Possession: "Ready to move", "Building age": "6 years", Parking: "1 covered", "RERA no.": "TN/29/Building/0187/2019" },
      amenities: ["Lift with power backup", "Covered parking", "24×7 security", "Gym", "Rainwater harvesting", "Children’s play area"],
      description: "Corner flat on the 7th floor with cross-ventilation and an east-facing balcony. Walking distance to Velachery MRTS and Phoenix Marketcity. Society maintenance is paid up to March.",
      base: 12_500_000, step: 100_000, emd: 1_250_000, start: T0 - 2 * HR, end: T0 + 25 * MIN, inspection: "Sat 4 Oct and Sun 5 Oct, 10 am to 4 pm", views: 214 }),
    mk({ id: 102, media: [{ type: "photo", url: "/demo/p28.jpg" }, { type: "photo", url: "/demo/p35.jpg" }], art: "villa", type: "Independent villa", title: "G+1 villa with garden, Kondapur", city: "Hyderabad", locality: "Kondapur",
      address: "Plot 44, Silver Oak Enclave, Kondapur, Hyderabad 500084",
      facts: { "Plot area": "2,400 sq ft (267 sq yd)", "Built-up area": "3,150 sq ft", Configuration: "4 BHK, 4 bath", Floors: "Ground + 1", Facing: "North", Possession: "Ready to move", "Building age": "9 years", "RERA no.": "Not applicable (resale)" },
      amenities: ["Private garden", "Two-car porch", "Borewell + municipal water", "Solar water heater", "Gated community"],
      description: "North-facing villa in a gated community of 60 homes. 10 minutes to HITEC City. Recently repainted; modular kitchen included.",
      base: 21_000_000, step: 100_000, emd: 2_100_000, start: T0 - 26 * HR, end: T0 + 3 * HR + 20 * MIN, inspection: "Daily by appointment, 11 am to 5 pm", views: 388 }),
    mk({ id: 103, media: [{ type: "photo", url: "/demo/p12.jpg" }, { type: "photo", url: "/demo/p14.jpg" }], art: "plot", type: "Plots", title: "DTCP-approved corner plot, Oragadam", city: "Chennai", locality: "Oragadam",
      address: "Plot 112, Green Acres Layout, Oragadam – Sriperumbudur Road, Chennai 602105",
      facts: { "Plot area": "2,178 sq ft", Dimensions: "33 × 66 ft", Facing: "South-east (corner)", Approval: "DTCP 214/2021", "Road width": "30 ft", Possession: "Immediate", Patta: "Individual patta", "RERA no.": "TN/01/Layout/0921/2021" },
      amenities: ["Corner plot", "Tar roads", "Street lights", "Overhead tank", "Compound wall for layout"],
      description: "Corner plot in an approved layout near the Oragadam industrial corridor. Clear title with individual patta.",
      base: 3_800_000, step: 50_000, emd: 380_000, start: T0 - 50 * MIN, end: T0 + 47 * MIN, inspection: "Sat 4 Oct, 9 am to 1 pm (site visit van from Tambaram)", views: 156 }),
    mk({ id: 104, media: [{ type: "photo", url: "/demo/p10.jpg" }, { type: "photo", url: "/demo/p11.jpg" }], art: "tower", type: "Apartment", title: "3 BHK apartment, Marine Plaza, MG Road", city: "Kochi", locality: "MG Road",
      address: "Unit G-03, Marine Plaza, MG Road, Ernakulam, Kochi 682016",
      facts: { "Carpet area": "1,380 sq ft", Configuration: "3 BHK, 3 bath", Floor: "6th of 14", Facing: "East", Possession: "Ready to move", "Building age": "12 years", "RERA no.": "Not applicable" },
      amenities: ["Gated community", "Street light", "24×7 security", "Power backup"],
      description: "Apartment in a gated block on MG Road, close to the waterfront. Vacant possession on payment of the balance.",
      base: 18_000_000, step: 100_000, emd: 1_800_000, start: T0 - 1 * HR, end: T0 + 2 * HR + 30 * MIN, extendMin: 10, inspection: "Mon to Fri, 3 pm to 6 pm, with prior call", views: 97 }),
    mk({ id: 105, media: [{ type: "photo", url: "/demo/p20.jpg" }, { type: "photo", url: "/demo/p13.jpg" }], art: "tower", type: "Apartment", title: "2 BHK apartment, Gachibowli", city: "Hyderabad", locality: "Gachibowli",
      address: "Flat 1204, Lumbini Towers, Gachibowli, Hyderabad 500032",
      facts: { "Carpet area": "1,120 sq ft", Configuration: "2 BHK, 2 bath", Floor: "12th of 20", Facing: "West", Possession: "Ready to move", "Building age": "4 years", Parking: "1 covered", "RERA no.": "P02400002917" },
      amenities: ["Clubhouse", "Swimming pool", "Gym", "Lift with power backup", "Intercom"],
      description: "High-floor 2 BHK with lake view. Society has a clubhouse and pool. Close to the financial district.",
      base: 9_200_000, step: 50_000, emd: 920_000, start: T0 + 3 * DAY, end: T0 + 3 * DAY + 4 * HR, inspection: "Sat 11 Oct, 10 am to 2 pm", views: 61 }),
    mk({ id: 106, media: [{ type: "photo", url: "/demo/p2.jpg" }, { type: "photo", url: "/demo/p19.jpg" }], art: "villa", type: "Independent bungalow", title: "Single-storey house, Saibaba Colony", city: "Coimbatore", locality: "Saibaba Colony",
      address: "17, 3rd Cross, Saibaba Colony, Coimbatore 641011",
      facts: { "Plot area": "3,000 sq ft", "Built-up area": "1,850 sq ft", Configuration: "3 BHK, 2 bath", Floors: "Ground", Facing: "West", Possession: "Ready to move", "Building age": "22 years", "RERA no.": "Not applicable (resale)" },
      amenities: ["Car porch", "Front garden", "Borewell", "Terrace access"],
      description: "Older independent house on a wide plot in a quiet residential street. Suits rebuilding or renovation.",
      base: 10_500_000, step: 50_000, emd: 1_050_000, start: T0 - 3 * DAY, end: T0 - 2 * DAY, inspection: "—", views: 302 }),
    mk({ id: 107, media: [{ type: "photo", url: "/demo/p8.jpg" }, { type: "photo", url: "/demo/p24.jpg" }], art: "tower", type: "Apartment", title: "Penthouse with terrace, Adyar", city: "Chennai", locality: "Adyar",
      address: "PH-1, Riverside Residency, Besant Avenue Road, Adyar, Chennai 600020",
      facts: { "Carpet area": "3,200 sq ft", Configuration: "4 BHK, 5 bath", Floor: "Top (18th)", Facing: "South", Possession: "Ready to move", "Building age": "3 years", Parking: "3 covered", "RERA no.": "TN/29/Building/0412/2022" },
      amenities: ["Private terrace", "Private lift lobby", "Clubhouse", "Concierge", "Power backup"],
      description: "Private sale to selected bidders only. Full-floor penthouse with a 900 sq ft terrace and river views.",
      visibility: "private", invited: [ME, "B-1007"],
      base: 55_000_000, step: 500_000, emd: 5_500_000, start: T0 - 30 * MIN, end: T0 + 4 * HR, inspection: "By appointment with 360watts", views: 12 }),
  ];

  // Seed bid history for lots that have started.
  const bids: Bid[] = [];
  let bidId = 1;
  const seeds: Record<number, number> = { 101: 18, 102: 7, 103: 33, 104: 4, 106: 21 };
  for (const l of lots) {
    if (l.start >= T0) continue;
    const r = rng(seeds[l.id] ?? 1), until = Math.min(T0, l.end);
    const n = l.end < T0 ? 14 : 4 + Math.floor(r() * 7);
    let amt = l.base, t = l.start + (until - l.start) * 0.08, prev = "";
    const list: Bid[] = [];
    for (let i = 0; i < n; i++) {
      let who;
      do { who = bidders[1 + Math.floor(r() * (bidders.length - 1))]; } while (who.id === prev);
      if (l.id === 102 && i === n - 2) who = bidders[0]; // I was outbid on 102
      prev = who.id;
      list.push({ id: `b${bidId++}`, lotId: l.id, by: who.id, byName: who.name, amount: amt, at: Math.round(t) });
      amt += l.step * (1 + Math.floor(r() * 2));
      t += (until - t) * (0.15 + r() * 0.25);
    }
    bids.push(...list);
  }
  const lead = (lotId: number, at: number) => {
    const top = bids.filter((b) => b.lotId === lotId).sort((a, b) => b.amount - a.amount)[0];
    const l = lots.find((x) => x.id === lotId)!;
    bids.push({ id: `b${bidId++}`, lotId, by: ME, byName: bidders[0].name, amount: top.amount + l.step, at });
  };
  lead(101, T0 - 3 * MIN); // I lead on 101
  lead(106, lots[5].end - 2 * MIN); // I won 106












































































  await q`truncate users, lots, sessions, applications, audit, throttle restart identity cascade`;
  await q`alter sequence bid_seq restart`;
  await q`alter sequence payment_seq restart with 5`;
  await q`alter sequence app_seq restart with 101`;
  await q`alter sequence bidder_seq restart with 1061`;
  await q`insert into users ${q(users)}`;
  for (const l of lots) {
    await q`insert into lots (id, title, type, city, state, locality, address, description, art, facts, amenities, media, base, step, emd, starts_at, ends_at, orig_end, extend_min, inspection, views, visibility, invited, demo)
      values (${l.id}, ${l.title}, ${l.type}, ${l.city}, ${STATE[l.city] ?? ""}, ${l.locality}, ${l.address}, ${l.description}, ${l.art}, ${q.json(l.facts)}, ${q.json(l.amenities)}, ${q.json(l.media as never)},
        ${l.base}, ${l.step}, ${l.emd}, ${l.start}, ${l.end}, ${l.origEnd}, ${l.extendMin}, ${l.inspection}, ${l.views}, ${l.visibility}, ${q.array(l.invited)}, true)`;
  }
  await q`select setval('lots_id_seq', 107)`;
  await q`insert into bids ${q(bids.map((b) => ({ lot_id: b.lotId, user_id: b.by, amount: b.amount, at: b.at })))}`;

  // The sample listings (ids 108 on): a few bids on the ones already open, from rotating demo bidders.
  const extra = await insertDemoLots(q, T0), r2 = rng(7);
  const more = extra.filter((l) => l.start < T0 && l.end > T0).flatMap((l, i) => {
    const n = 1 + (i % 4);
    return Array.from({ length: n }, (_, k) => ({ lot_id: l.id, user_id: bidders[1 + ((i + k) % (bidders.length - 1))].id, amount: l.base + k * l.step, at: Math.round(l.start + (T0 - l.start) * ((k + 1) / (n + 1))) + Math.floor(r2() * 1000) }));
  });
  await q`insert into bids ${q(more)}`;

  const emd: Record<number, EmdState> = { 101: "paid", 102: "paid", 103: "none", 104: "pending", 105: "none", 106: "paid", 107: "paid" };
  for (const [id, s] of Object.entries(emd)) if (s !== "none") await q`insert into emd (user_id, lot_id, state) values (${ME}, ${Number(id)}, ${s})`;
  await q`insert into watch (user_id, lot_id) values (${ME}, 101), (${ME}, 105)`;

  const pay = [
    ["p1", 104, ME, 1_800_000, "HDFCR52025100812345", 5 * HR, "pending"], ["p2", 103, "B-1046", 380_000, "SBIN425100899112", 9 * HR, "pending"],
    ["p3", 102, "B-1038", 2_100_000, "ICICR42025100733021", 1 * DAY, "verified"], ["p4", 101, "B-1060", 1_250_000, "UTIBR52025100611987", 2 * DAY, "verified"],
  ] as const;
  for (const [id, lot, who, amount, utr, ago, status] of pay)
    await q`insert into payments (id, lot_id, bidder_id, amount, utr, at, status) values (${id}, ${lot}, ${who}, ${amount}, ${utr}, ${T0 - ago}, ${status})`;

  const apps = [
    ["A-77", "Harish Kumar", "Chennai", 2 * HR, "+91 97000 02201", "harish.k@example.in", { Documents: "ok", EMD: "wait" }],
    ["A-79", "Meera Pillai", "Kochi", 1 * DAY, "+91 94000 07734", "meera.p@example.in", { Documents: "no", EMD: "wait" }],
    ["A-80", "Suresh Babu", "Bengaluru", 29 * HR, "+91 99000 00412", "suresh.b@example.in", { Documents: "ok", EMD: "ok" }],
  ] as const;
  for (const [id, name, city, ago, phone, email, checks] of apps)
    await q`insert into applications (id, name, email, phone, city, address, submitted, checks) values (${id}, ${name}, ${email}, ${phone}, ${city}, ${`${city} (full address pending)`}, ${T0 - ago}, ${q.json(checks)})`;
}
