"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useEnquiries, useMe } from "@/lib/queries";
import type { Role } from "@/lib/types";
import { Avatar } from "./avatar";
import { Icon, Logo, type IconName } from "./icons";
import { pushOff } from "./push";
import { ThemeToggle } from "./theme-toggle";
import { Container, cn } from "./ui";

const NAV: Record<Role, { href: string; label: string }[]> = {
  bidder: [{ href: "/", label: "Auctions" }, { href: "/my-bids", label: "My bids" }, { href: "/watchlist", label: "Watchlist" }],
  admin: [{ href: "/", label: "All auctions" }, { href: "/admin/listings", label: "Listings" }, { href: "/admin/bidders", label: "Bidders" }, { href: "/admin/enquiries", label: "Enquiries" }],
};

const subscribeHash = (cb: () => void) => { addEventListener("hashchange", cb); return () => removeEventListener("hashchange", cb); };
export const useHash = () => useSyncExternalStore(subscribeHash, () => location.hash, () => "");

export function Header() {
  const { data: me } = useMe();
  const path = usePathname(), hash = useHash(), router = useRouter(), qc = useQueryClient();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, []);

  const items = me ? NAV[me.role] : [];
  // A link is current when the path matches and, for hash links, the hash matches too. Lot pages count as "Auctions".
  const current = (href: string) => {
    const [p, h] = href.split("#");
    const here = path.startsWith("/auctions/") ? "/" : path;
    if (h) return here === p && hash === `#${h}`;
    return here === p && !(items.some((i) => i.href.startsWith(`${p}#`) && i.href.endsWith(hash) && hash));
  };
  const logout = async () => { await pushOff(); await api("/logout", { method: "POST", body: {} }); qc.clear(); router.push("/login"); };

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-sheet">
      <Container className="flex min-h-14 items-center gap-3 lg:min-h-16 lg:gap-6">
        <Link href="/" className="flex min-w-0 items-center gap-2 whitespace-nowrap font-display text-base font-semibold no-underline sm:gap-2.5 lg:text-lg">
          <Logo className="h-6 w-auto lg:h-8" />
          <span>Assets eAuction<small className="hidden font-sans text-xs font-medium leading-none text-muted lg:block">Verified property e-auctions</small></span>
        </Link>
        <nav aria-label="Main" className={cn("lg:flex lg:flex-1 lg:gap-1", open ? "absolute inset-x-0 top-16 flex flex-col border-b border-line bg-sheet px-4 pb-4 pt-2" : "hidden")}>
          {items.map((i) => (
            <Link key={i.href} href={i.href} onClick={() => setOpen(false)} aria-current={current(i.href) ? "page" : undefined}
              className={cn("whitespace-nowrap px-3 py-2.5 text-sm font-medium no-underline hover:bg-paper lg:py-2", current(i.href) ? "text-ink shadow-[inset_0_-2px_0_var(--ink)]" : "text-ink-2")}>
              {i.label}
            </Link>
          ))}
          <button type="button" onClick={logout} className="whitespace-nowrap px-3 py-2.5 text-left text-sm font-medium text-ink-2 hover:bg-paper lg:py-2 lg:ml-auto">Log out</button>
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2 lg:ml-0">
          <ThemeToggle />
          {me && (
            <Link href="/profile" aria-label="Your profile" aria-current={path === "/profile" ? "page" : undefined} className="flex min-h-11 items-center gap-2 rounded-s text-sm no-underline hover:bg-paper">
              <span className="hidden text-right leading-tight lg:block">{me.name}<br /><span className="text-xs text-muted">{me.role === "admin" ? "Admin" : "Verified bidder"}</span></span>
              <Avatar name={me.name} src={me.avatar} />
            </Link>
          )}
          <button type="button" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)} className="hidden size-11 place-items-center rounded-s hover:bg-paper">
            <Icon name="menu" />
          </button>
        </div>
      </Container>
    </header>
  );
}

const TABS: Record<Role, [href: string, label: string, icon: IconName][]> = {
  admin: [["/", "Auctions", "home"], ["/admin/listings", "Listings", "list"], ["/admin/bidders", "Bidders", "users"], ["/admin/enquiries", "Enquiries", "file"]],
  bidder: [["/", "Auctions", "home"], ["/my-bids", "My bids", "tag"], ["/watchlist", "Watchlist", "heart"], ["/profile", "Profile", "user"]],
};

/** The signed-in tab bar on phones and tablets, as on the public pages. Pages with their own bottom bar hide it. */
export function AppTabs() {
  const { data: me } = useMe();
  const path = usePathname();
  const { data: enq } = useEnquiries(me?.role === "admin");
  // an auction page has its bid bar, the listing form and bulk upload their own action bars
  if (!me || path.startsWith("/auctions/") || /^\/admin\/listings\/(new|import|\d+\/edit)/.test(path)) return null;
  const fresh = (enq ?? []).filter((e) => e.status === "new").length;
  const on = (href: string) => (href === "/" ? path === "/" : path.startsWith(href)) || (href === "/admin/bidders" && path.startsWith("/admin/verification"));
  return (
    <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 rounded-t-[12px] border-t border-line bg-sheet pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_8px_var(--shadow)] lg:hidden">
      {TABS[me.role].map(([href, label, icon]) => (
        <Link key={href} href={href} aria-current={on(href) ? "page" : undefined} className={cn("grid h-[62px] content-center justify-items-center gap-0.5 text-[12px] no-underline", on(href) ? "font-semibold text-live" : "text-ink-2")}>
          <span className={cn("relative grid h-6.5 w-13 place-items-center rounded-full", on(href) && "bg-leaf-soft")}>
            <Icon name={icon} className="size-5" />
            {href === "/admin/enquiries" && fresh > 0 && <b aria-label={`${fresh} new`} className="absolute -top-1 right-1.5 grid min-w-4 place-items-center rounded-full bg-brick px-1 text-[10px] leading-4 text-on-sem">{fresh}</b>}
          </span>{label}
        </Link>
      ))}
    </nav>
  );
}
