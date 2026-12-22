"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { logoutCustomerAction } from "@/app/compte/actions";
import { CATEGORIES } from "@/lib/categories";

const row = "block border-b border-gray-200 py-3.5 text-[16px] font-semibold";

/** Menu latéral coulissant, identique sur toutes les pages publiques. */
export function SiteMenu({ name }: { name: string | null }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const [mounted, setMounted] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", esc);
    const focus = setTimeout(() => closeButton.current?.focus(), 80);
    return () => {
      clearTimeout(focus);
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Ouvrir le menu" aria-expanded={open} className="grid h-11 w-11 place-items-center rounded-full border border-gray-200">
        <svg viewBox="0 0 24 24" className="h-6 w-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>

      {mounted &&
        createPortal(
          <div className={`fixed inset-0 z-[60] flex justify-start bg-black/60 font-admin text-ink transition-all duration-300 motion-reduce:transition-none ${open ? "visible opacity-100" : "invisible opacity-0"}`} onClick={close}>
            <aside role="dialog" aria-modal="true" aria-label="Menu" onClick={(e) => e.stopPropagation()} className={`h-full w-[84%] max-w-xs overflow-y-auto bg-white px-5 pb-8 pt-4 shadow-sheet transition-transform duration-300 ease-out motion-reduce:transition-none ${open ? "translate-x-0" : "-translate-x-full"}`}>
              <div className="flex items-center justify-between">
                <p className="text-[15px] font-bold">{name ? `Bonjour ${name}` : "Menu"}</p>
                <button type="button" ref={closeButton} onClick={close} aria-label="Fermer le menu" className="grid h-11 w-11 place-items-center text-[26px]">×</button>
              </div>
              <nav aria-label="Principal">
                <Link href="/" onClick={close} className={row}>Accueil</Link>
                <Link href="/#evenements" onClick={close} className={row}>Événements</Link>
                <details className="border-b border-gray-200">
                  <summary className="cursor-pointer py-3.5 text-[16px] font-semibold">Catégories</summary>
                  <div className="pb-2 pl-4">
                    {CATEGORIES.map((c) => (
                      <Link key={c.key} href={`/?categorie=${c.key}#evenements`} onClick={close} className="block py-2.5 text-[15px] text-mute">{c.label}</Link>
                    ))}
                  </div>
                </details>
                {name && <Link href="/compte" onClick={close} className={row}>Mes billets</Link>}
                <Link href="/vendre" onClick={close} className={row}>Vendre mes tickets</Link>
                <Link href="/espace/connexion" onClick={close} className={row}>Espace organisateur</Link>
                <Link href="/#a-propos" onClick={close} className={row}>À propos</Link>
                <Link href="/#contact" onClick={close} className={row}>Contact</Link>
              </nav>
              {name ? (
                <form action={logoutCustomerAction} className="mt-6">
                  <button className="min-h-12 w-full rounded-full border border-gray-300 font-bold">Se déconnecter</button>
                </form>
              ) : (
                <div className="mt-6 space-y-3 text-center text-[15px] font-bold">
                  <Link href="/compte/connexion" onClick={close} className="flex min-h-12 items-center justify-center rounded-full border border-gray-300">Se connecter</Link>
                  <Link href="/compte/inscription" onClick={close} className="flex min-h-12 items-center justify-center rounded-full bg-brand text-white">Créer un compte</Link>
                </div>
              )}
            </aside>
          </div>,
          document.body,
        )}
    </>
  );
}
