import { Urbanist } from "next/font/google";
import { Suspense } from "react";
import { BottomNav } from "@/components/mobile";

// The phone hero's line matches the 360watts.com title.
const urbanist = Urbanist({ variable: "--font-urbanist", subsets: ["latin"] });

// The logged-out frame: each page draws its own header; phones and tablets also get the bottom tab bar.
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <div className={urbanist.variable}>{children}<Suspense><BottomNav /></Suspense></div>;
}
