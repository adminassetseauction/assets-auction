import type { Media } from "./media";
export type Role = "admin" | "bidder";
export type Art = "tower" | "villa" | "plot" | "shop";
export const PROPERTY_TYPES = ["Plots", "Apartment", "Independent bungalow", "Independent villa"] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];
const HOME = ["Gated community", "Children's park", "Swimming pool", "Gym / sports hall", "Community hall", "Street light", "Convenience store", "24×7 RO water", "24×7 security", "Power backup"];
/** The features an admin can tick for each type. They are stored in `amenities` and are what the public filters match. */
export const FEATURES: Record<PropertyType, string[]> = {
  Plots: ["Housing site", "Agri land", "Commercial land", "Industrial land"],
  Apartment: HOME,
  "Independent bungalow": ["Garden", "Swimming pool", "24×7 RO water", "24×7 security", "Power backup"],
  "Independent villa": HOME,
};
/** Details every type has. Stored in `facts` under these names. */
export const FACT_OPTIONS = {
  Shastra: ["Vastu", "Manaiyadi", "Vedic"],
  Age: ["New", "Old"],
  Availability: ["Ready-to-move in", "Construction completed", "Construction on-going", "Construction-to-start"],
  Legal: ["Nil Encumbrance Certificate (EC)", "Patta / Chitta / Khata Registration", "Non-Agricultural (NA) Conversion Order", "Occupancy Certificate (OC)", "Completion Certificate (CC)", "DTCP Approval", "RERA Approval", "Yet-to-be-verified"],
} as const;
const NA_ORDER = "Non-Agricultural (NA) Conversion Order";
/** The legal options for a type. Agri land has not been converted, so it has no NA Conversion Order. */
export const legalFor = (type: PropertyType, features: readonly string[]) => LEGAL[type].filter((l) => !(l === NA_ORDER && features.includes("Agri land")));
/** The legal documents that make sense for each type: plots have land papers, buildings have completion and approval papers. */
export const LEGAL: Record<PropertyType, readonly string[]> = {
  Plots: ["Nil Encumbrance Certificate (EC)", "Patta / Chitta / Khata Registration", "Non-Agricultural (NA) Conversion Order"],
  Apartment: ["Occupancy Certificate (OC)", "Completion Certificate (CC)", "DTCP Approval", "RERA Approval", "Yet-to-be-verified"],
  "Independent villa": ["Occupancy Certificate (OC)", "Completion Certificate (CC)", "DTCP Approval", "RERA Approval", "Yet-to-be-verified"],
  "Independent bungalow": ["Occupancy Certificate (OC)", "Completion Certificate (CC)", "DTCP Approval", "RERA Approval", "Yet-to-be-verified"],
};
export type LotStatus = "draft" | "upcoming" | "live" | "ended";
export type EmdState = "none" | "pending" | "paid";

export interface User { id: string; name: string; username: string; role: Role; email?: string; phone?: string; city?: string; verifiedOn?: number; avatar?: string }

export interface Bid { id: string; lotId: number; by: string; byName: string; amount: number; at: number; extended?: boolean }

/** A property as stored. Money is in rupees, times are epoch milliseconds. */
export interface Lot {
  id: number;
  title: string;
  type: PropertyType;
  city: string; // the district
  state: string;
  /** Admin only: bidders get an empty locality and address, so a property is only placed by district and state. */
  locality: string;
  address: string;
  /** Optional https link to the property on a map (Google Maps etc.). Shown to bidders when the admin adds one. */
  mapUrl: string;
  description: string;
  art: Art;
  facts: Record<string, string>;
  amenities: string[];
  media: Media[];
  base: number;
  step: number;
  emd: number;
  start: number;
  end: number;
  /** Scheduled end before any auto-extension. */
  origEnd: number;
  extendMin: number;
  inspection: string;
  views: number;
  /** public: every verified bidder sees it. private: only the bidders in `invited`. */
  visibility: "public" | "private";
  /** Bidder ids allowed to see a private listing. Sent to the admin only; bidders always get an empty list. */
  invited: string[];
  /** Saved without bidding details (price, times). Admin only: hidden from bidders until published. */
  draft: boolean;
  /** A draft the admin chose to show on the landing page as "Yet to be scheduled": no price, no dates, no bidding. */
  announced: boolean;
  /** A sample listing, not a real property. Shown with a "Demo" badge; the admin can remove them all. */
  demo: boolean;
  /** Switched off: bidders cannot see it or bid on it. Admin only keeps it. Used to park the demo listings. */
  hidden: boolean;
}

/** One row on the auctions list and the admin tables. */
export interface LotSummary extends Lot {
  highest: number | null;
  leaderId: string | null;
  leaderName: string | null;
  participants: number;
  bidCount: number;
  /** The signed-in bidder's own latest bid on this lot, if any. */
  myBid: number | null;
  watching: boolean;
}

/** Everything the lot page and the live stream need. */
export interface LotDetail extends LotSummary {
  bids: Bid[];
  online: number;
  emdCollected: number;
  emdState: EmdState;
  /** The signed-in bidder's own auto-bid limit on this lot, if set. Nobody else ever sees it. */
  myAutoCap: number | null;
  /** Server clock when this snapshot was made; the client keeps the offset. */
  now: number;
}

export interface Application {
  id: string; name: string; email: string; phone: string; city: string; address: string | null; submitted: number;
  checks: Record<string, "ok" | "wait" | "no">;
  status: "open" | "approved" | "rejected";
}

/** What a seller says about the property when they write in. Every part is optional. */
export interface EnquiryDetails { type?: PropertyType; bhk?: string; area?: string; features?: string[]; shastra?: string; age?: string; availability?: string; legal?: string }

export interface Enquiry {
  id: number; name: string; company: string; email: string; phone: string; /** "buyer": someone who could not find a property; property is what they want and expectedPrice their budget. */
  sellerType: "owner" | "developer" | "buyer"; property: string; city: string; expectedPrice: string; details: EnquiryDetails;
  submitted: number; status: "new" | "contacted" | "listed" | "closed";
}

export type RefundState = "due" | "retained" | "refunded" | "forfeited";
/** refund: set once the auction has closed. due = give it back; retained = the winner's, counted toward the price; forfeited = the winner defaulted. */
export interface EmdPayment { id: string; lotId: number; lotTitle: string; bidderId: string; bidderName: string; amount: number; utr: string; at: number; status: "pending" | "verified"; refund?: RefundState | null; required: number; refundRef?: string | null; refundedAt?: number | null; mode?: string | null; refundMode?: string | null }

export type SettlementStatus = "no_sale" | "awaiting_deposit" | "awaiting_balance" | "completed" | "defaulted";
/** What happens after an auction closes: the winner pays 25% of the price (EMD included) within 48 hours and the rest within 15 days. */
export interface Settlement {
  lotId: number; lotTitle: string; winnerId: string | null; winnerName: string | null; amount: number; emdPaid: number;
  depositAmount: number; balanceAmount: number; depositDueAt: number; balanceDueAt: number | null; status: SettlementStatus;
  /** How and when each payment arrived, once the company has recorded it. */
  depositMode: string | null; depositRef: string | null; depositAt: number | null; balanceMode: string | null; balanceRef: string | null; balanceAt: number | null;
}

/** A winner's own view of what they owe after a close. */
export interface Win { lotId: number; lotTitle: string; amount: number; emdPaid: number; depositAmount: number; balanceAmount: number; depositDueAt: number; balanceDueAt: number | null; status: SettlementStatus }

export interface SavedSearch { id: number; q: string; city: string; type: string; band: string }

export interface Person { id: string; name: string; username: string; active: boolean; verifiedOn: number; email: string | null; phone: string | null; city: string | null; address: string | null }

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;
  min?: number;
  constructor(message: string, status: number, extra?: { fieldErrors?: Record<string, string>; min?: number }) {
    super(message);
    this.status = status;
    this.fieldErrors = extra?.fieldErrors;
    this.min = extra?.min;
  }
}

/** A listing as a visitor who is not signed in sees it. */
export type PublicLot = Pick<LotSummary, "id" | "title" | "type" | "city" | "state" | "art" | "media" | "base" | "start" | "end" | "highest" | "participants" | "facts" | "emd" | "amenities">;
/** A "Yet to be scheduled" card on the landing page. Deliberately has no price or dates. */
export type SoonLot = Pick<Lot, "id" | "title" | "type" | "city" | "state" | "art" | "media" | "facts" | "amenities">;
export type SoonLotDetail = SoonLot & Pick<Lot, "description" | "facts" | "amenities">;
/** The logged-out lot page: no address, locality or bidder detail. */
export type PublicLotDetail = PublicLot & Pick<Lot, "description" | "amenities" | "step" | "extendMin">;
