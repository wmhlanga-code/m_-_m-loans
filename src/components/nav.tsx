"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HomeIcon, LoansIcon, PeopleIcon, PlusIcon, SettingsIcon } from "./icons";

const ITEMS = [
  { href: "/", label: "Dashboard", Icon: HomeIcon },
  { href: "/loans", label: "Loans", Icon: LoansIcon },
  { href: "/borrowers", label: "Borrowers", Icon: PeopleIcon },
  { href: "/settings", label: "Settings", Icon: SettingsIcon },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/loans") return pathname === "/loans" || (pathname.startsWith("/loans/") && pathname !== "/loans/new");
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-white px-4 py-6 lg:flex">
      <Link href="/" className="mb-8 px-3 text-lg font-semibold tracking-tight">
        M&amp;M Loans
      </Link>
      <Link
        href="/loans/new"
        className="mb-6 flex min-h-11 items-center justify-center gap-2 rounded-lg bg-ink px-4 font-medium text-white hover:bg-ink/90"
      >
        <PlusIcon /> New loan
      </Link>
      <nav aria-label="Main" className="flex flex-col gap-1">
        {ITEMS.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium ${
                active ? "bg-paper text-ink" : "text-muted hover:bg-paper hover:text-ink"
              }`}
            >
              <Icon /> {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const newActive = pathname === "/loans/new";
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {ITEMS.slice(0, 2).map((item) => (
          <NavItem key={item.href} {...item} active={isActive(pathname, item.href)} />
        ))}
        <li>
          <Link
            href="/loans/new"
            aria-current={newActive ? "page" : undefined}
            className="flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-medium"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-white">
              <PlusIcon />
            </span>
            <span className={newActive ? "text-ink" : "text-muted"}>New loan</span>
          </Link>
        </li>
        {ITEMS.slice(2).map((item) => (
          <NavItem key={item.href} {...item} active={isActive(pathname, item.href)} />
        ))}
      </ul>
    </nav>
  );
}

function NavItem({
  href,
  label,
  Icon,
  active,
}: {
  href: string;
  label: string;
  Icon: (typeof ITEMS)[number]["Icon"];
  active: boolean;
}) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={`flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium ${
          active ? "text-ink" : "text-muted"
        }`}
      >
        <Icon className={active ? "stroke-[2.2]" : undefined} />
        {label}
      </Link>
    </li>
  );
}
