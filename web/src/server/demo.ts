import type { Sql } from "postgres";
import { FACT_OPTIONS, FEATURES, LEGAL, type Art, type PropertyType } from "@/lib/types";

// Demo listings: every one is flagged `demo`, so the site can show a "Demo" badge and the admin can remove them in one go.
// Photos are in public/demo (Unsplash, free licence), named p<number>.jpg.
const MIN = 60_000;
const ART: Record<PropertyType, Art> = { Apartment: "tower", "Independent bungalow": "villa", "Independent villa": "villa", "Plots": "plot" };

// type, title, city, state, locality, facts, base, step, start (minutes from now), end (minutes from now), photos, and features (land type or amenities)
type Row = [PropertyType, string, string, string, string, Record<string, string>, number, number, number, number, number[], string[]?];
const apt = (area: string, bhk: string, floor: string, facing = "East") => ({ "Carpet area": `${area} sq ft`, Configuration: bhk, Floor: floor, Facing: facing, Possession: "Ready to move" });
const house = (plot: string, built: string, bhk: string, floors = "Ground + 1", facing = "North") => ({ "Plot area": `${plot} sq ft`, "Built-up area": `${built} sq ft`, Configuration: bhk, Floors: floors, Facing: facing, Possession: "Ready to move" });
const plot = (area: string, dim: string, facing: string, approval = "DTCP approved") => ({ "Plot area": `${area} sq ft`, Dimensions: dim, Facing: facing, Approval: approval, Patta: "Individual patta", Possession: "Immediate" });

const ROWS: Row[] = [
  ["Apartment", "2 BHK apartment, Anna Nagar", "Chennai", "Tamil Nadu", "Anna Nagar", apt("1,050", "2 BHK, 2 bath", "4th of 9"), 8_400_000, 50_000, -300, 40, [3, 6]],
  ["Apartment", "3 BHK apartment, Porur", "Chennai", "Tamil Nadu", "Porur", apt("1,480", "3 BHK, 3 bath", "11th of 18", "North"), 11_200_000, 100_000, -90, 600, [16, 9]],
  ["Apartment", "3 BHK apartment, RS Puram", "Coimbatore", "Tamil Nadu", "RS Puram", apt("1,720", "3 BHK, 3 bath", "5th of 8", "West"), 9_800_000, 50_000, -1500, 1300, [20, 13]],
  ["Apartment", "2 BHK apartment, Whitefield", "Bengaluru", "Karnataka", "Whitefield", apt("1,180", "2 BHK, 2 bath", "9th of 16"), 10_500_000, 100_000, -200, 2500, [8, 21]],
  ["Apartment", "3 BHK apartment, Madhapur", "Hyderabad", "Telangana", "Madhapur", apt("1,950", "3 BHK, 4 bath", "14th of 22", "South"), 16_800_000, 100_000, 2 * 24 * 60, 2 * 24 * 60 + 360, [3, 35]],
  ["Apartment", "2 BHK apartment, Kakkanad", "Kochi", "Kerala", "Kakkanad", apt("1,090", "2 BHK, 2 bath", "6th of 12", "East"), 6_900_000, 50_000, -2000, 4000, [16, 22]],
  ["Apartment", "2 BHK apartment, KK Nagar", "Madurai", "Tamil Nadu", "KK Nagar", apt("980", "2 BHK, 2 bath", "2nd of 5", "North"), 4_600_000, 25_000, -60, 130, [20, 18]],
  ["Apartment", "3 BHK apartment, Navalur", "Chennai", "Tamil Nadu", "Navalur", apt("1,620", "3 BHK, 3 bath", "8th of 15", "East"), 13_500_000, 100_000, 3 * 24 * 60, 3 * 24 * 60 + 360, [8, 24]],
  ["Independent bungalow", "Independent house, Peelamedu", "Coimbatore", "Tamil Nadu", "Peelamedu", house("2,400", "1,900", "3 BHK, 3 bath"), 12_800_000, 100_000, -400, 900, [2, 13]],
  ["Independent villa", "Villa with private pool, ECR", "Chennai", "Tamil Nadu", "East Coast Road", house("4,800", "4,100", "4 BHK, 5 bath", "Ground + 1", "East"), 38_500_000, 250_000, -120, 300, [15, 32]],
  ["Independent villa", "Contemporary villa, Narsingi", "Hyderabad", "Telangana", "Narsingi", house("3,600", "3,300", "4 BHK, 4 bath"), 31_000_000, 250_000, -50, 2900, [28, 35]],
  ["Independent bungalow", "Corner house, JP Nagar", "Bengaluru", "Karnataka", "JP Nagar", house("2,400", "2,700", "4 BHK, 4 bath", "Ground + 2", "West"), 24_500_000, 200_000, 1 * 24 * 60, 1 * 24 * 60 + 480, [27, 18]],
  ["Independent bungalow", "Bungalow, Vijayanagar", "Mysuru", "Karnataka", "Vijayanagar", house("3,000", "2,300", "3 BHK, 3 bath", "Ground + 1", "South"), 17_500_000, 100_000, -700, 480, [30, 24]],
  ["Independent villa", "Waterfront villa, Kumbalangi", "Kochi", "Kerala", "Kumbalangi", house("5,400", "3,100", "4 BHK, 4 bath", "Ground + 1", "West"), 26_000_000, 200_000, -30, 1700, [0, 9]],
  ["Independent bungalow", "Duplex house, Anna Nagar", "Madurai", "Tamil Nadu", "Anna Nagar", house("1,800", "2,000", "3 BHK, 3 bath", "Duplex"), 9_400_000, 50_000, 4 * 24 * 60, 4 * 24 * 60 + 360, [19, 6]],
  ["Independent bungalow", "Courtyard home, Srirangam", "Tiruchirappalli", "Tamil Nadu", "Srirangam", house("2,100", "1,700", "3 BHK, 2 bath", "Ground", "East"), 7_800_000, 50_000, -900, 1500, [31, 13]],
  ["Plots", "Residential plot, Perundurai Road", "Erode", "Tamil Nadu", "Perundurai Road", plot("1,800", "30 × 60 ft", "East"), 3_200_000, 25_000, -150, 70, [12]],
  ["Plots", "DTCP plot, Thiruvallur", "Thiruvallur", "Tamil Nadu", "Thiruvallur", plot("1,200", "30 × 40 ft", "North"), 2_450_000, 25_000, -500, 3000, [14]],
  ["Plots", "Plot near Sulur", "Coimbatore", "Tamil Nadu", "Sulur", plot("2,400", "40 × 60 ft", "South-east", "DTCP / CMDA approved"), 4_200_000, 50_000, -250, 1000, [4]],
  ["Plots", "Corner plot, Omalur Road", "Salem", "Tamil Nadu", "Omalur Road", plot("1,500", "30 × 50 ft", "West (corner)"), 2_900_000, 25_000, 2 * 24 * 60, 2 * 24 * 60 + 300, [12, 4]],
  ["Plots", "Layout plot, Avinashi Road", "Tiruppur", "Tamil Nadu", "Avinashi Road", plot("1,650", "33 × 50 ft", "North"), 3_600_000, 25_000, -45, 400, [14, 12]],
  ...more(),
];

/**
 * 50 more listings across South India, so the lists, filters and pages have volume. Each is made from its type, city and
 * locality; size, price, times, photos and details follow from its place in the list, so they come out the same every time.
 */
function more(): Row[] {
  const STATES: Record<string, string> = {
    Chennai: "Tamil Nadu", Coimbatore: "Tamil Nadu", Madurai: "Tamil Nadu", Tiruchirappalli: "Tamil Nadu", Salem: "Tamil Nadu", Vellore: "Tamil Nadu", Hosur: "Tamil Nadu", Tirunelveli: "Tamil Nadu",
    Bengaluru: "Karnataka", Mysuru: "Karnataka", Mangaluru: "Karnataka", Hyderabad: "Telangana", Warangal: "Telangana",
    Kochi: "Kerala", Thiruvananthapuram: "Kerala", Kozhikode: "Kerala", Thrissur: "Kerala", Visakhapatnam: "Andhra Pradesh", Vijayawada: "Andhra Pradesh",
  };
  const A = "Apartment", B = "Independent bungalow", V = "Independent villa", P = "Plots";
  const LIST: [PropertyType, string, string][] = [
    [A, "Chennai", "Adyar"], [A, "Chennai", "OMR, Sholinganallur"], [A, "Chennai", "Tambaram"], [A, "Chennai", "Perambur"], [A, "Coimbatore", "Saravanampatti"],
    [A, "Bengaluru", "Electronic City"], [A, "Bengaluru", "Hebbal"], [A, "Bengaluru", "Sarjapur Road"], [A, "Bengaluru", "Yelahanka"], [A, "Hyderabad", "Kondapur"],
    [A, "Hyderabad", "Kukatpally"], [A, "Hyderabad", "Miyapur"], [A, "Kochi", "Edappally"], [A, "Kochi", "Vyttila"], [A, "Thiruvananthapuram", "Kazhakoottam"],
    [A, "Visakhapatnam", "MVP Colony"], [A, "Vijayawada", "Benz Circle"], [A, "Mangaluru", "Kadri"], [A, "Madurai", "Bypass Road"], [A, "Hosur", "Mathigiri"],
    [B, "Chennai", "Mylapore"], [B, "Coimbatore", "Vadavalli"], [B, "Tiruchirappalli", "Thillai Nagar"], [B, "Salem", "Fairlands"], [B, "Bengaluru", "Basavanagudi"],
    [B, "Mysuru", "Kuvempunagar"], [B, "Kozhikode", "Nadakkavu"], [B, "Thrissur", "Punkunnam"], [B, "Hyderabad", "Alwal"], [B, "Vellore", "Gandhi Nagar"],
    [V, "Chennai", "Injambakkam"], [V, "Bengaluru", "Whitefield"], [V, "Bengaluru", "Devanahalli"], [V, "Hyderabad", "Gachibowli"], [V, "Hyderabad", "Shamshabad"],
    [V, "Coimbatore", "Thudiyalur"], [V, "Kochi", "Kakkanad"], [V, "Thiruvananthapuram", "Kovalam"], [V, "Mangaluru", "Bejai"], [V, "Visakhapatnam", "Rushikonda"],
    [P, "Chennai", "Padappai"], [P, "Chennai", "Thiruporur"], [P, "Coimbatore", "Kinathukadavu"], [P, "Madurai", "Thirumangalam"], [P, "Tirunelveli", "Palayamkottai"],
    [P, "Hosur", "Bagalur Road"], [P, "Mysuru", "Bogadi"], [P, "Hyderabad", "Adibatla"], [P, "Warangal", "Hanamkonda"], [P, "Vijayawada", "Gannavaram"],
  ];
  const FACING = ["East", "North", "West", "South", "North-east", "South-east"];
  const PHOTOS: Record<PropertyType, number[][]> = {
    Apartment: [[3, 9], [8, 18], [16, 21], [20, 24], [3, 22], [8, 35], [16, 13], [20, 6]],
    "Independent bungalow": [[2, 24], [23, 18], [26, 9], [27, 21], [30, 13], [31, 22], [33, 35]],
    "Independent villa": [[0, 21], [15, 32], [25, 24], [28, 35], [29, 18], [34, 22], [36, 9]],
    Plots: [[4, 12], [12, 14], [14, 4]],
  };
  const pick = <T,>(xs: readonly T[], i: number) => xs[i % xs.length];
  const step = (b: number) => (b < 5e6 ? 25_000 : b < 15e6 ? 50_000 : b < 3e7 ? 100_000 : 250_000);
  return LIST.map(([type, city, locality], i): Row => {
    const facing = pick(FACING, i), n = 1 + (i % 4); // bedrooms, 1 to 4
    let title: string, facts: Record<string, string>, base: number;
    if (type === "Apartment") {
      const area = 550 + n * 380 + (i % 3) * 60;
      title = `${n} BHK apartment, ${locality}`;
      facts = apt(area.toLocaleString("en-IN"), `${n} BHK, ${Math.max(1, n - (i % 2))} bath`, `${2 + (i % 11)}th of ${14 + (i % 9)}`, facing);
      base = Math.round((area * (5_200 + (i % 5) * 900)) / 50_000) * 50_000;
    } else if (type === "Plots") {
      const w = pick([30, 33, 40, 50], i), d = pick([40, 50, 60, 80], i + 1);
      title = `${pick(["Residential plot", "Corner plot", "Layout plot", "DTCP plot"], i)}, ${locality}`;
      facts = plot((w * d).toLocaleString("en-IN"), `${w} × ${d} ft`, facing, pick(["DTCP approved", "CMDA approved", "BMRDA approved", "HMDA approved"], i));
      base = Math.round((w * d * (1_100 + (i % 6) * 450)) / 25_000) * 25_000;
    } else {
      const plotArea = 1_800 + (i % 5) * 600, built = plotArea - 300 + (i % 3) * 400, beds = Math.max(3, n);
      title = type === B ? `${pick(["Independent house", "Corner house", "Bungalow", "Duplex house"], i)}, ${locality}` : `${pick(["Villa", "Gated-community villa", "Villa with pool", "Contemporary villa"], i)}, ${locality}`;
      facts = house(plotArea.toLocaleString("en-IN"), built.toLocaleString("en-IN"), `${beds} BHK, ${beds} bath`, pick(["Ground + 1", "Ground", "Duplex", "Ground + 2"], i), facing);
      base = Math.round((built * (type === V ? 9_500 : 6_000) + (i % 4) * 1_500_000) / 100_000) * 100_000;
    }
    const all = FEATURES[type];
    const feats = type === "Plots" ? [pick(all, i)] : all.filter((_, k) => (k + i) % 3 !== 0).slice(0, 4 + (i % 3));
    const extra = { Shastra: pick(FACT_OPTIONS.Shastra, i), Age: pick(FACT_OPTIONS.Age, i), Availability: pick(FACT_OPTIONS.Availability, i + 1), Legal: pick(LEGAL[type], i) };
    if (type === "Plots") delete (extra as Partial<typeof extra>).Availability;
    // a third open in the coming days, the rest are live and close from within the hour to a few days out
    const s = i % 3 === 0 ? (1 + (i % 5)) * 24 * 60 : -(30 + ((i * 137) % 2_400)), e = s + (i % 3 === 0 ? 360 : 60 + ((i * 211) % 5_000));
    return [type, title, city, STATES[city], locality, { ...facts, ...extra }, base, step(base), s, e, pick(PHOTOS[type], i), feats];
  });
}

// Private by invitation: invited are all active bidders at the time the demo is added, so they can be seen working.
const PRIVATE = new Set(["Villa with private pool, ECR", "Waterfront villa, Kumbalangi"]);

/** Insert the demo listings that are not there yet. Returns the new lots so a caller with demo bidders can add bids. */
export async function insertDemoLots(q: Sql, T0: number) {
  const out: { id: number; base: number; step: number; start: number; end: number }[] = [];
  const have = new Set((await q<{ title: string }[]>`select title from lots where demo`).map((r) => r.title));
  const bidders = (await q<{ id: string }[]>`select id from users where role = 'bidder' and active`).map((r) => r.id);
  for (const [type, title, city, state, locality, facts, base, step, s, e, photos, feats] of ROWS) {
    if (have.has(title)) continue;
    const priv = PRIVATE.has(title);
    const start = T0 + s * MIN, end = T0 + e * MIN, emd = Math.round(base / 10);
    const media = photos.map((n) => ({ type: "photo", url: `/demo/p${n}.jpg` }));
    const [{ id }] = await q<{ id: number }[]>`insert into lots (title, type, city, state, locality, address, description, art, facts, amenities, media, base, step, emd, starts_at, ends_at, orig_end, extend_min, inspection, views, demo, visibility, invited)
      values (${title}, ${type}, ${city}, ${state}, ${locality}, ${`Demo address, ${locality}, ${city}`}, ${"Demo listing, not a real property. Photos are stock images."}, ${ART[type]}, ${q.json(facts)}, ${q.json(feats ?? [])}, ${q.json(media)},
        ${base}, ${step}, ${emd}, ${start}, ${end}, ${end}, 5, ${"Open house Sat and Sun, 10 am to 4 pm"}, ${20 + Math.floor(base / step) % 90}, true, ${priv ? "private" : "public"}, ${q.array(priv ? bidders : [])}) returning id`;
    out.push({ id, base, step, start, end });
  }
  return out;
}

export const DEMO_COUNT = ROWS.length;
