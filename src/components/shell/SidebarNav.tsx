"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/kandidat", label: "Kandidat Beli" },
  { href: "/", label: "Ringkasan Pasar" },
  { href: "/scanner", label: "Scanner Pra-Pasar" },
  { href: "/backtest", label: "Backtest" },
  { href: "/tanya-ai", label: "Tanya AI" },
];

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Navigasi utama" className="flex flex-col gap-1">
      {links.map((link) => {
        const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`rounded-md border-l-2 px-3 py-2 text-sm transition-colors ${
              active
                ? "border-accent bg-soft font-medium text-fg"
                : "border-transparent text-muted hover:bg-soft hover:text-fg"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
