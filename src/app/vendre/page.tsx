import { SiteHeader } from "@/components/SiteHeader";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { effectiveRate } from "@/lib/commission";
import { SITE_NAME } from "@/lib/env";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Vendre mes tickets en ligne au Cameroun",
  description: "Créez votre événement, vendez vos tickets par Mobile Money et carte bancaire, contrôlez l'entrée par QR code. Sans frais d'inscription.",
  alternates: { canonical: "/vendre" },
};

const STEPS = [
  ["Créez votre compte", "Quelques minutes : votre organisation, votre téléphone, votre e-mail."],
  ["Ajoutez votre événement", "Affiche, date, lieu, types de pass et prix. Notre équipe le relit avant publication."],
  ["Vendez et contrôlez l'entrée", "Vos clients paient par Mobile Money ou carte et reçoivent leur ticket par e-mail avec un QR code que vous scannez à l'entrée."],
  ["Recevez vos reversements", "Suivez vos ventes en direct ; nous vous reversons le montant des ventes, commission déduite."],
] as const;

export default async function SellPage() {
  const settings = await getSettings();
  const rate = effectiveRate(null, settings);
  const open = settings.organizers_open === "true";
  return (
    <div className="min-h-screen bg-white">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 py-10">
        <h1 className="max-w-2xl text-[28px] font-extrabold leading-tight">Vendez les tickets de votre événement en ligne</h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-gray-600">
          Une billetterie simple pour les organisateurs du Cameroun : paiement Mobile Money et carte, tickets avec QR code envoyés par e-mail, suivi des ventes en direct.
        </p>
        {open && (
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/espace/inscription" className="rounded-full bg-brand px-6 py-3 text-[15px] font-bold text-white hover:bg-brand-dark">Créer mon compte organisateur</Link>
            <span className="text-[13px] text-gray-500">Gratuit : {rate} % de commission seulement sur les tickets vendus.</span>
          </div>
        )}
        <ol className="mt-10 grid gap-4 sm:grid-cols-2">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="rounded-2xl border border-gray-200 p-5">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-soft text-[14px] font-extrabold text-brand">{i + 1}</span>
              <h2 className="mt-3 text-[16px] font-extrabold">{title}</h2>
              <p className="mt-1 text-[14px] leading-relaxed text-gray-600">{text}</p>
            </li>
          ))}
        </ol>
      </main>
      <SiteFooter />
    </div>
  );
}
