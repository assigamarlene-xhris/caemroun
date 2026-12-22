"use client";

import Link from "next/link";

const LINKS = [
  { href: "/", label: "Accueil" },
  { href: "/#evenements", label: "Événements" },
  { href: "/#a-propos", label: "À propos" },
  { href: "/#contact", label: "Contact" },
  { href: "/vendre", label: "Vendre mes tickets" },
];

/** En-tête de l'accueil. Le menu mobile utilise <details> : il fonctionne sans JavaScript. */
export function HomeHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#09080B]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex items-center gap-2" aria-label="TikAfrik, accueil">
          <svg viewBox="0 0 32 32" className="h-9 w-9 -rotate-[25deg] text-[#D10F47]" fill="currentColor" aria-hidden>
            <path d="M2 8h28v5a3 3 0 0 0 0 6v5H2v-5a3 3 0 0 0 0-6z" />
          </svg>
          <span>
            <span className="block text-[23px] font-extrabold leading-none tracking-tight">
              Tik<span className="text-[#E5114F]">Afrik</span>
            </span>
            <span className="block text-[10px] text-white/70">Achetez, réservez, vibrez</span>
          </span>
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-7 text-[14px] font-semibold lg:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-[#FF4576]">{l.label}</Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link href="/espace/connexion" className="hidden min-h-10 items-center rounded-full border border-white/30 px-5 text-[14px] font-semibold lg:flex">Se connecter</Link>
          <Link href="/espace/inscription" className="hidden min-h-10 items-center rounded-full bg-[#B30A3C] px-5 text-[14px] font-bold lg:flex">S’inscrire</Link>
          <details className="lg:hidden">
            <summary aria-label="Menu" className="grid h-11 w-11 cursor-pointer list-none place-items-center rounded-full border border-white/20 [&::-webkit-details-marker]:hidden">
              <svg viewBox="0 0 24 24" className="h-6 w-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </summary>
            <nav aria-label="Menu" className="absolute inset-x-0 top-16 border-b border-white/15 bg-[#09080B] px-4 pb-5">
              {LINKS.map((l) => (
                <a key={l.href} href={l.href} onClick={(e) => e.currentTarget.closest("details")?.removeAttribute("open")} className="block border-b border-white/10 py-3.5 text-[16px] font-semibold">{l.label}</a>
              ))}
              <div className="mt-4 grid grid-cols-2 gap-3 text-[15px] font-bold">
                <Link href="/espace/connexion" className="flex min-h-12 items-center justify-center rounded-full border border-white/30">Se connecter</Link>
                <Link href="/espace/inscription" className="flex min-h-12 items-center justify-center rounded-full bg-[#B30A3C]">S’inscrire</Link>
              </div>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
