import { SiteHeader } from "@/components/SiteHeader";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Flash } from "@/components/Flash";
import { SITE_NAME } from "@/lib/env";
import { getOrganizer } from "@/lib/organizer-auth";
import { loginOrganizerAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Connexion organisateur", robots: { index: false, follow: false } };

export default async function OrgLoginPage({ searchParams }: { searchParams: { ok?: string; err?: string } }) {
  const o = await getOrganizer();
  if (o?.status === "ACTIVE") redirect("/espace");
  return (
    <div className="min-h-screen bg-[#F6F7F8] font-admin text-ink">
      <SiteHeader />
      <div className="grid place-items-center px-5 py-10">
      <form action={loginOrganizerAction} className="w-full max-w-sm">
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900">Espace organisateur</h1>
        <p className="mb-6 mt-1 text-[13px] text-slate-500">Connectez-vous pour gérer vos événements et vos ventes.</p>
        <Flash ok={searchParams.ok} err={searchParams.err} />
        <label className="label" htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" required autoComplete="username" className="input mb-4 py-2.5" />
        <label className="label" htmlFor="password">Mot de passe</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className="input mb-6 py-2.5" />
        <button className="btn btn-primary w-full py-2.5">Se connecter</button>
        <p className="mt-5 text-center text-[13px] text-slate-500">
          Pas encore de compte ?{" "}
          <Link href="/espace/inscription" className="font-semibold text-brand hover:underline">Vendre mes tickets</Link>
        </p>
      </form>
      </div>
    </div>
  );
}
