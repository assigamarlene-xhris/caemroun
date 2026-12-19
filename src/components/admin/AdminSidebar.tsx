"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ComponentType, type SVGProps } from "react";
import {
  IconBadge,
  IconCalendar,
  IconCard,
  IconClose,
  IconDashboard,
  IconMail,
  IconExternal,
  IconLogout,
  IconMenu,
  IconPercent,
  IconReceipt,
  IconScan,
  IconSearch,
  IconUser,
  IconUsers,
  IconWallet,
} from "./icons";
import { ResponsiveTables } from "./ResponsiveTables";

type Icon = ComponentType<SVGProps<SVGSVGElement>>;
type Item = { href: string; label: string; icon: Icon; exact?: boolean; count?: "orders" | "organizers" };

type Group = { title: string; items: Item[] };

const ADMIN_GROUPS: Group[] = [
  { title: "Pilotage", items: [{ href: "/admin", label: "Tableau de bord", icon: IconDashboard, exact: true }] },
  {
    title: "Billetterie",
    items: [
      { href: "/admin/events", label: "Événements", icon: IconCalendar },
      { href: "/admin/orders", label: "Commandes", icon: IconReceipt, count: "orders" },
      { href: "/admin/send-tickets", label: "Envoyer un billet", icon: IconMail },
      { href: "/admin/organizers", label: "Organisateurs", icon: IconUsers, count: "organizers" },
      { href: "/admin/coupons", label: "Coupons", icon: IconPercent },
      { href: "/admin/badges", label: "Badges", icon: IconBadge },
      { href: "/admin/checkin", label: "Contrôle d'entrée", icon: IconScan },
    ],
  },
  {
    title: "Paramètres",
    items: [
      { href: "/admin/settings/payments", label: "Paiements", icon: IconCard },
      { href: "/admin/settings/organizers", label: "Organisateurs et commission", icon: IconUsers },
      { href: "/admin/settings/email", label: "E-mails", icon: IconMail },
      { href: "/admin/email-preview", label: "Aperçu des e-mails", icon: IconReceipt },
      { href: "/admin/settings/seo", label: "Référencement (SEO)", icon: IconSearch },
    ],
  },
];

const ORGANIZER_GROUPS: Group[] = [
  { title: "Pilotage", items: [{ href: "/espace", label: "Tableau de bord", icon: IconDashboard, exact: true }] },
  {
    title: "Billetterie",
    items: [
      { href: "/espace/events", label: "Mes événements", icon: IconCalendar },
      { href: "/espace/orders", label: "Ventes", icon: IconReceipt },
      { href: "/espace/checkin", label: "Contrôle d'entrée", icon: IconScan },
    ],
  },
  {
    title: "Compte",
    items: [
      { href: "/espace/payouts", label: "Reversements", icon: IconWallet },
      { href: "/espace/profile", label: "Mon profil", icon: IconUser },
    ],
  },
];

/** Barre de navigation du bas sur téléphone : les 4 écrans du quotidien + « Menu » pour tout le reste. */
const ADMIN_TABS: Item[] = [
  { href: "/admin", label: "Accueil", icon: IconDashboard, exact: true },
  { href: "/admin/events", label: "Événements", icon: IconCalendar },
  { href: "/admin/orders", label: "Commandes", icon: IconReceipt, count: "orders" },
  { href: "/admin/checkin", label: "Entrée", icon: IconScan },
];
const ORGANIZER_TABS: Item[] = [
  { href: "/espace", label: "Accueil", icon: IconDashboard, exact: true },
  { href: "/espace/events", label: "Événements", icon: IconCalendar },
  { href: "/espace/orders", label: "Ventes", icon: IconReceipt },
  { href: "/espace/checkin", label: "Entrée", icon: IconScan },
];

type Props = {
  email: string;
  siteName: string;
  counts: { orders?: number; organizers?: number };
  logout: () => void | Promise<void>;
  variant?: "admin" | "organizer";
};

export function AdminSidebar({ email, siteName, counts, logout, variant = "admin" }: Props) {
  const GROUPS = variant === "organizer" ? ORGANIZER_GROUPS : ADMIN_GROUPS;
  const TABS = variant === "organizer" ? ORGANIZER_TABS : ADMIN_TABS;
  const path = usePathname();
  const [open, setOpen] = useState(false);

  // ferme le menu mobile à chaque changement de page
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  // le fond ne défile pas derrière le menu ouvert
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const brand = (
    <Link href={variant === "organizer" ? "/espace" : "/admin"} className="flex items-center gap-2.5">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-[15px] font-extrabold text-white">
        {siteName.charAt(0).toUpperCase()}
      </span>
      <span className="leading-tight">
        <span className="block text-[15px] font-bold text-white">{siteName}</span>
        <span className="block text-[11px] text-slate-400">{variant === "organizer" ? "Espace organisateur" : "Administration"}</span>
      </span>
    </Link>
  );

  const nav = (
    <nav aria-label="Navigation admin" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
      {GROUPS.map((g) => (
        <div key={g.title}>
          <p className="mb-1.5 px-3 text-[11px] font-medium text-slate-500">{g.title}</p>
          <ul className="space-y-0.5">
            {g.items.map((it) => {
              const active = it.exact ? path === it.href : path.startsWith(it.href);
              const Icon = it.icon;
              const count = it.count ? (counts[it.count] ?? 0) : 0;
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    aria-current={active ? "page" : undefined}
                    className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition ${
                      active ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    {active && <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-r bg-brand" />}
                    <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? "text-white" : "text-slate-400 group-hover:text-slate-200"}`} />
                    <span className="flex-1 truncate">{it.label}</span>
                    {count > 0 && (
                      <span className="rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">{count}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const footer = (
    <div className="border-t border-white/10 p-3">
      <Link
        href="/"
        target="_blank"
        className="flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-300 transition hover:bg-white/5 hover:text-white"
      >
        <IconExternal className="h-[18px] w-[18px] text-slate-400" />
        Voir le site
      </Link>
      <div className="mt-2 flex items-center gap-2.5 rounded-lg bg-white/5 px-3 py-2">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-600 text-[12px] font-bold text-white">
          {email.charAt(0).toUpperCase() || "A"}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-medium text-white">{email}</p>
          <p className="text-[11px] text-slate-400">{variant === "organizer" ? "Organisateur" : "Administrateur"}</p>
        </div>
        <form action={logout}>
          <button aria-label="Se déconnecter" title="Se déconnecter" className="rounded-md p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white">
            <IconLogout className="h-[18px] w-[18px]" />
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      {/* barre du haut sur mobile */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
        <button onClick={() => setOpen(true)} aria-label="Ouvrir le menu" aria-expanded={open} className="-ml-1 rounded-lg p-2 text-slate-700 hover:bg-slate-100">
          <IconMenu className="h-5 w-5" />
        </button>
        <Link href={variant === "organizer" ? "/espace" : "/admin"} className="text-[15px] font-bold text-slate-900">
          {siteName}
        </Link>
        <Link href="/" target="_blank" aria-label="Voir le site" className="-mr-1 rounded-lg p-2 text-slate-500 hover:bg-slate-100">
          <IconExternal className="h-5 w-5" />
        </Link>
      </div>

      {/* tiroir mobile */}
      {open && <div className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden" onClick={() => setOpen(false)} aria-hidden />}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-[#15171C] lg:w-64 transition-transform duration-200 lg:z-30 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5">
          {brand}
          <button onClick={() => setOpen(false)} aria-label="Fermer le menu" className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden">
            <IconClose className="h-5 w-5" />
          </button>
        </div>
        {nav}
        {footer}
      </aside>

      {/* barre du bas sur téléphone */}
      <nav
        aria-label="Navigation rapide"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {TABS.map((t) => {
            const active = t.exact ? path === t.href : path.startsWith(t.href);
            const Icon = t.icon;
            const count = t.count ? (counts[t.count] ?? 0) : 0;
            return (
              <li key={t.href}>
                <Link
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex flex-col items-center gap-0.5 px-1 pb-2 pt-2.5 text-[10.5px] font-semibold transition ${active ? "text-brand" : "text-slate-500"}`}
                >
                  {active && <span className="absolute inset-x-5 top-0 h-[3px] rounded-b bg-brand" />}
                  <span className="relative">
                    <Icon className="h-[22px] w-[22px]" />
                    {count > 0 && (
                      <span className="absolute -right-2.5 -top-1.5 grid min-w-[16px] place-items-center rounded-full bg-brand px-1 text-[9px] font-bold leading-4 text-white">{count}</span>
                    )}
                  </span>
                  {t.label}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Ouvrir le menu complet"
              className="flex w-full flex-col items-center gap-0.5 px-1 pb-2 pt-2.5 text-[10.5px] font-semibold text-slate-500"
            >
              <IconMenu className="h-[22px] w-[22px]" />
              Menu
            </button>
          </li>
        </ul>
      </nav>
      <ResponsiveTables />
    </>
  );
}
