// Email over SMTP (free Gmail works). Set SMTP_USER (the Gmail address) and SMTP_PASS (a Google "app password", not the account password).
// Optional: SMTP_HOST (default smtp.gmail.com), MAIL_FROM (default "Assets eAuction <SMTP_USER>"), SITE_URL.
// Without SMTP_USER and SMTP_PASS nothing is sent and the admin passes the login on by hand. Gmail allows roughly 500 emails a day.
import nodemailer from "nodemailer";
import { enquiryLines } from "@/lib/enquiry";
import type { EnquiryDetails } from "@/lib/types";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const site = () => process.env.SITE_URL ?? "https://assetseauction.online";
const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

/** true once the email was accepted by the mail server. Never throws. */
async function send(to: string, subject: string, text: string, html: string): Promise<boolean> {
  const user = process.env.SMTP_USER, pass = process.env.SMTP_PASS;
  if (!user || !pass) return false;
  try {
    await nodemailer.createTransport({ host: process.env.SMTP_HOST ?? "smtp.gmail.com", port: 465, secure: true, auth: { user, pass }, connectionTimeout: 8000, socketTimeout: 8000 })
      .sendMail({ from: process.env.MAIL_FROM ?? `Assets eAuction <${user}>`, to, subject, text, html });
    return true;
  } catch { return false; }
}

/** Tells the team a seller wrote in. Goes to ENQUIRY_TO, or to the sending Gmail address when that is not set. */
export function sendEnquiry(f: { name: string; company?: string; email: string; phone: string; sellerType: string; property: string; city: string; expectedPrice: string; details?: EnquiryDetails }): Promise<boolean> {
  const to = process.env.ENQUIRY_TO ?? process.env.SMTP_USER;
  if (!to) return Promise.resolve(false);
  const lines = enquiryLines(f.details ?? {});
  if (f.sellerType === "buyer") return send(to, `New buyer request: ${f.property}, ${f.city}`,
    `${f.name} is looking for: ${f.property}, ${f.city}.
Budget: ${f.expectedPrice || "not given"}
Phone: ${f.phone}
Email: ${f.email || "not given"}

Review: ${site()}/admin/enquiries`,
    `<p><b>${esc(f.name)}</b> is looking for: ${esc(f.property)}, ${esc(f.city)}.</p><p>Budget: ${esc(f.expectedPrice || "not given")}<br>Phone: ${esc(f.phone)}<br>Email: ${esc(f.email || "not given")}</p><p><a href="${site()}/admin/enquiries">Review enquiries</a></p>`);
  return send(to, `New seller enquiry: ${f.property}`,
    `${f.name}${f.company ? ` of ${f.company}` : ""} (${f.sellerType}) wants to sell: ${f.property}, ${f.city}.
Expected price: ${f.expectedPrice || "not given"}
Phone: ${f.phone}
Email: ${f.email || "not given"}${lines.map(([k, v]) => `\n${k}: ${v}`).join("")}

Review: ${site()}/admin/enquiries`,
    `<p><b>${esc(f.name)}</b>${f.company ? ` of ${esc(f.company)}` : ""} (${esc(f.sellerType)}) wants to sell: ${esc(f.property)}, ${esc(f.city)}.</p><p>Expected price: ${esc(f.expectedPrice || "not given")}<br>Phone: ${esc(f.phone)}<br>Email: ${esc(f.email || "not given")}${lines.map(([k, v]) => `<br>${esc(k)}: ${esc(v)}`).join("")}</p><p><a href="${site()}/admin/enquiries">Review enquiries</a></p>`);
}

export function sendLogin(to: string, name: string, username: string, password: string): Promise<boolean> {
  const s = site();
  return send(to, "Your Assets eAuction bidding login",
    `Hello ${name},\n\nYou are verified to bid on Assets eAuction.\n\nSign in: ${s}/login\nUsername: ${username}\nPassword: ${password}\n\nPlease change your password after your first sign-in (Profile > Password).`,
    `<p>Hello ${esc(name)},</p><p>You are verified to bid on Assets eAuction.</p><p>Sign in: <a href="${s}/login">${s}/login</a><br>Username: <b>${esc(username)}</b><br>Password: <b>${esc(password)}</b></p><p>Please change your password after your first sign-in (Profile &gt; Password).</p>`);
}

/** The previous leader learns someone bid higher. Amounts only: never who. */
export function sendOutbid(to: string, name: string, lot: { id: number; title: string; end: number }, amount: number): Promise<boolean> {
  const url = `${site()}/auctions/${lot.id}`;
  const closes = new Date(lot.end).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  return send(to, `You have been outbid: ${lot.title}`,
    `Hello ${name},\n\nAnother bidder has bid ${inr(amount)} on ${lot.title}. The auction closes ${closes} (IST).\n\nBid again: ${url}`,
    `<p>Hello ${esc(name)},</p><p>Another bidder has bid <b>${inr(amount)}</b> on <b>${esc(lot.title)}</b>. The auction closes ${closes} (IST).</p><p><a href="${url}">Bid again</a></p>`);
}

const closesAt = (end: number) => new Date(end).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Sent once to everyone watching or bidding, in the last hour. Plain facts, no pressure. */
export function sendClosingSoon(to: string, name: string, lot: { id: number; title: string; end: number }, price: number): Promise<boolean> {
  const url = `${site()}/auctions/${lot.id}`;
  return send(to, `Closing within the hour: ${lot.title}`,
    `Hello ${name},\n\n${lot.title} closes ${closesAt(lot.end)} (IST). The current bid is ${inr(price)}.\n\nOpen the auction: ${url}`,
    `<p>Hello ${esc(name)},</p><p><b>${esc(lot.title)}</b> closes ${closesAt(lot.end)} (IST). The current bid is <b>${inr(price)}</b>.</p><p><a href="${url}">Open the auction</a></p>`);
}

/** A property that fits one of the bidder's saved searches has just been listed. */
export function sendNewMatch(to: string, name: string, lot: { id: number; title: string; city: string; base: number; start: number }): Promise<boolean> {
  const url = `${site()}/auctions/${lot.id}`;
  return send(to, `New property for your saved search: ${lot.title}`,
    `Hello ${name},\n\n${lot.title} in ${lot.city} has been listed from ${inr(lot.base)}. Bidding opens ${closesAt(lot.start)} (IST).\n\nView it: ${url}`,
    `<p>Hello ${esc(name)},</p><p><b>${esc(lot.title)}</b> in ${esc(lot.city)} has been listed from <b>${inr(lot.base)}</b>. Bidding opens ${closesAt(lot.start)} (IST).</p><p><a href="${url}">View it</a></p>`);
}

/** The winner's next steps, sent once after the close. */
export function sendWon(to: string, name: string, w: { lotTitle: string; amount: number; depositAmount: number; balanceAmount: number; depositDueAt: number }): Promise<boolean> {
  const url = `${site()}/my-bids#won`;
  const steps = `1. Within 48 hours (by ${closesAt(w.depositDueAt)} IST): pay ${inr(w.depositAmount)}, which is 25% of the price less your earnest money.\n2. Within 15 days after that: pay the balance of ${inr(w.balanceAmount)}.\n3. Then the sale is registered in your name; Assets eAuction will guide you.`;
  return send(to, `You won: ${w.lotTitle}`,
    `Hello ${name},\n\nCongratulations. You won ${w.lotTitle} at ${inr(w.amount)}.\n\n${steps}\n\nTrack your steps: ${url}`,
    `<p>Hello ${esc(name)},</p><p>Congratulations. You won <b>${esc(w.lotTitle)}</b> at <b>${inr(w.amount)}</b>.</p><ol>${steps.split("\n").map((l) => `<li>${esc(l.slice(3))}</li>`).join("")}</ol><p><a href="${url}">Track your steps</a></p>`);
}
