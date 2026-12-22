"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/", "Accueil"],
  ["/#evenements", "Événements"],
  ["/#a-propos", "À propos"],
  ["/#contact", "Contact"],
  ["/vendre", "Vendre mes tickets"],
] as const;

/** Navigation horizontale de la version web. */
export function MainNav() {
  const path = usePathname();
  return (
    <nav aria-label="Navigation" className="hidden items-center gap-1 text-[14px] font-semibold lg:flex">
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={`rounded-xl px-4 py-2.5 transition-colors ${path === href ? "bg-brand text-white" : "hover:text-brand"}`}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
