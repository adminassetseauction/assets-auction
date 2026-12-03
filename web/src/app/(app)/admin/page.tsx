import { redirect } from "next/navigation";

// The admin overview was removed: the admin lands on All auctions.
export default function AdminHome() {
  redirect("/");
}
