import { SiteHeader } from "@/components/SiteHeader";
import Link from "next/link";
import { Flash } from "@/components/Flash";
import { effectiveRate } from "@/lib/commission";
import { SITE_NAME } from "@/lib/env";
import { getSettings } from "@/lib/settings";
import { signupOrganizerAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Créer mon compte organisateur", robots: { index: false, follow: true } };

export default async function OrgSignupPage({ searchParams }: { searchParams: { err?: string } }) {
  const settings = await getSettings();
  const rate = effectiveRate(null, settings);
  const open = settings.organizers_open === "true";
  return (
    <div className="min-h-screen bg-[#F6F7F8] font-admin text-ink">
      <SiteHeader />
      <div className="grid place-items-center px-5 py-10">
      <form action={signupOrganizerAction} className="w-full max-w-md">
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900">Vendre mes tickets</h1>
        <p className="mb-6 mt-1 text-[13px] text-slate-500">Créez votre compte organisateur, ajoutez votre événement et encaissez par Mobile Money.</p>
        <Flash err={searchParams.err} />
        {!open ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">Les inscriptions sont fermées pour le moment.</p>
        ) : (
          <div className="card space-y-4">
            <div>
              <label className="label" htmlFor="orgName">Nom de l'organisation ou de l'événement</label>
              <input id="orgName" name="orgName" required className="input" placeholder="Ex : Yaoundé Live Productions" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="name">Votre nom</label>
                <input id="name" name="name" required autoComplete="name" className="input" />
              </div>
              <div>
                <label className="label" htmlFor="phone">Téléphone</label>
                <input id="phone" name="phone" required autoComplete="tel" className="input" placeholder="6XX XX XX XX" />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="email">E-mail</label>
              <input id="email" name="email" type="email" required autoComplete="email" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="password">Mot de passe (8 caractères minimum)</label>
              <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className="input" />
            </div>
            <label className="flex items-start gap-2.5 text-[13px] text-slate-600">
              <input type="checkbox" name="terms" required className="mt-0.5 h-4 w-4 accent-brand" />
              <span>
                J'accepte que {SITE_NAME} prélève une commission de <strong>{rate} %</strong> sur le prix des tickets vendus, et de lui confier l'encaissement. Voir la{" "}
                <Link href="/confidentialite" target="_blank" className="font-semibold text-brand hover:underline">politique de confidentialité</Link>.
              </span>
            </label>
            <button className="btn btn-primary w-full py-2.5">Créer mon compte</button>
          </div>
        )}
        <p className="mt-5 text-center text-[13px] text-slate-500">
          Déjà un compte ? <Link href="/espace/connexion" className="font-semibold text-brand hover:underline">Se connecter</Link>
        </p>
      </form>
      </div>
    </div>
  );
}
