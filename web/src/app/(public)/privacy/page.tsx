import type { Metadata } from "next";
import { Clause, LegalShell, List } from "@/components/legal";

export const metadata: Metadata = { title: "Privacy Notice and Grievance Contact · Assets eAuction" };

/** Placeholders in [brackets] are for the company and its lawyer to fill in or change before launch. */
export default function Privacy() {
  return (
    <LegalShell title="Privacy Notice and Grievance Contact" intro="What personal information Assets eAuction collects, why, who sees it, and how to reach us about it.">
      <h2 className="border-b border-line pb-2 text-2xl" id="privacy">Privacy Notice</h2>

      <Clause title="1. Who is responsible">
        <p>[Registered company name] (“Assets eAuction”, “we”) decides why and how your personal data is used. Contact details are at the end of this page.</p>
      </Clause>
      <Clause title="2. What we collect, and why">
        <List items={[
          <><b>Enquiries (buyers and sellers):</b> name, mobile number, email, city, and for sellers the property details and expected price. Used to contact you and to respond to your enquiry.</>,
          <><b>Getting verified to bid:</b> name, mobile number, email, city, PAN, the last 4 digits of your Aadhaar, an address proof document, and [the bank account you want refunds sent to]. Used to confirm who you are, run a background check, and refund money to the right account.</>,
          <><b>Your account and bidding:</b> your login name, a hashed password, your bids, the lots you watch, and a record of what your account did. Used to run auctions fairly and to settle sales.</>,
          <><b>Payments:</b> the amount, date, mode and reference (UTR) of each earnest money, deposit, balance and refund. Used to confirm payments and meet tax and audit duties.</>,
          <><b>Technical data:</b> a session cookie and a role cookie that keep you logged in, and your IP address for security and to limit abuse of forms. These are essential, so we do not show a cookie banner.</>,
        ]} />
        <p>We do not store your full Aadhaar number. Do not send us documents or details we have not asked for.</p>
      </Clause>
      <Clause title="3. The legal basis">
        <p>We use your data with your consent, which you give when you tick the box on a form, and for the lawful uses the law allows, such as meeting a legal duty or responding to a request you made. You can withdraw consent at any time; if you do, we may be unable to continue your verification or bidding, and we may need to keep records the law requires.</p>
      </Clause>
      <Clause title="4. Who sees it">
        <List items={[
          "Our staff who verify bidders, confirm payments and arrange sales.",
          "The seller and the buyer of a property, but only what is needed to complete that sale (for example the winner’s name and contact details).",
          "Service providers that host our site and database, and send email on our behalf [list: Vercel, Neon, Gmail SMTP or the current providers], under terms that protect your data.",
          "Banks, tax and other authorities, courts or police when the law requires it.",
        ]} />
        <p>We do not sell your data. Public lot pages never show a seller’s or bidder’s personal details.</p>
      </Clause>
      <Clause title="5. How long we keep it">
        <p>Enquiries that lead to nothing are kept for [12] months. Verification records and payment records are kept for [8] years after your last auction, because tax and audit rules require it. After that we delete them or make them anonymous.</p>
      </Clause>
      <Clause title="6. How we protect it">
        <p>Passwords are stored only as salted hashes, never in readable form. The site uses HTTPS. Admin actions on money and verification are written to an audit log. No system is perfectly safe; if a breach affects you, we will tell you and the authority as the law requires.</p>
      </Clause>
      <Clause title="7. Your rights">
        <p>You may ask us for a copy of your data, to correct it, to delete it, to withdraw consent, or to name someone to act for you if you die or cannot act. Write to the contact below. We will answer within [30] days.</p>
      </Clause>
      <Clause title="8. Children">
        <p>The site is for adults. We do not knowingly collect data from anyone under 18.</p>
      </Clause>
      <Clause title="9. Changes">
        <p>If we change this notice in a way that matters, we will say so on this page and, where needed, ask for your consent again.</p>
      </Clause>

      <h2 className="mt-4 border-b border-line pb-2 text-2xl" id="grievance">Grievance and contact</h2>

      <Clause title="Grievance Officer">
        <p>To raise a complaint about a listing, a bid, a payment, your data, or anything else on the site, write to our Grievance Officer.</p>
        <dl className="grid gap-1 rounded-m border border-line bg-sheet p-4 sm:grid-cols-[10rem_1fr]">
          <dt className="text-muted">Name</dt><dd>[Grievance Officer name]</dd>
          <dt className="text-muted">Email</dt><dd>[grievance email address]</dd>
          <dt className="text-muted">Phone</dt><dd>[phone number, working hours]</dd>
          <dt className="text-muted">Post</dt><dd>[Registered company name], [registered address]</dd>
        </dl>
        <p>We will acknowledge your complaint within [48 hours] and aim to resolve it within [15 days]. If you are not satisfied, you may take the matter to the Data Protection Board of India, a consumer forum, or the courts.</p>
      </Clause>
      <Clause title="Company details">
        <dl className="grid gap-1 rounded-m border border-line bg-sheet p-4 sm:grid-cols-[10rem_1fr]">
          <dt className="text-muted">Name</dt><dd>[Registered company name]</dd>
          <dt className="text-muted">CIN</dt><dd>[Corporate identity number]</dd>
          <dt className="text-muted">GSTIN</dt><dd>[GST number]</dd>
          <dt className="text-muted">RERA</dt><dd>[Agent registration number and state, if required]</dd>
          <dt className="text-muted">Address</dt><dd>[Registered address]</dd>
          <dt className="text-muted">General enquiries</dt><dd>[email address]</dd>
        </dl>
      </Clause>
    </LegalShell>
  );
}
