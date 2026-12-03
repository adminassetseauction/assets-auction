import { dueNotices, newLotHits, outbidNotice, sweepDue } from "./ops";
import { sendClosingSoon, sendNewMatch, sendOutbid, sendWon } from "./mail";
import { pushTo } from "./push";

const rupees = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

/** Tell the bidders who just lost the lead, by email and push. Amounts only: never who. */
export async function notifyOutbid(lotId: number, uids: string[], amount: number) {
  for (const uid of uids) {
    const n = await outbidNotice(lotId, uid);
    if (!n) continue;
    if (n.email) await sendOutbid(n.email, n.name, { id: lotId, title: n.title, end: n.end }, amount);
    await pushTo(uid, { title: "You have been outbid", body: `${rupees(amount)} on ${n.title}. Tap to bid again.`, url: `/auctions/${lotId}`, tag: `lot-${lotId}` });
  }
}

/** Send the closing-hour reminders and winner notices that are due. Safe to call often: each is claimed first, so it goes out once. */
export async function sweep() {
  const { closing, won } = await dueNotices();
  for (const c of closing) {
    if (c.email) await sendClosingSoon(c.email, c.name, c, c.price);
    await pushTo(c.userId, { title: "Closing within the hour", body: `${c.title}: the current bid is ${rupees(c.price)}.`, url: `/auctions/${c.id}`, tag: `lot-${c.id}` });
  }
  for (const w of won) {
    if (w.email) await sendWon(w.email, w.name, w);
    await pushTo(w.userId, { title: "You won the auction", body: `${w.lotTitle} at ${rupees(w.amount)}. Pay ${rupees(w.depositAmount)} within 48 hours.`, url: "/my-bids#won", tag: `won-${w.lotId}` });
  }
}

/** Run the sweep if a minute has passed since the last one. Called from busy paths (listing, bids, live lot pages) so no scheduler is needed. */
export async function sweepSoon() {
  if (await sweepDue()) await sweep();
}

/** Tell bidders whose saved search a newly published lot fits. */
export async function notifySaved(lotId: number) {
  for (const h of await newLotHits(lotId)) {
    if (h.email) await sendNewMatch(h.email, h.name, h.lot);
    await pushTo(h.userId, { title: "New property for your search", body: `${h.lot.title}, ${h.lot.city}, from ${rupees(h.lot.base)}.`, url: `/auctions/${h.lot.id}` });
  }
}
