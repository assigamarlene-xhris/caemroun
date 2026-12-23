import { PageHeader, Pill, Section } from "@/components/admin/ui";
import { Flash } from "@/components/Flash";
import { SITE_URL } from "@/lib/env";
import { fapshiConfigured } from "@/lib/fapshi";
import { getSettings } from "@/lib/settings";
import { savePaymentSettingsAction } from "@/app/admin/actions";

export const metadata = { title: "Paiements" };
export const dynamic = "force-dynamic";

export default async function PaymentSettingsPage({ searchParams }: { searchParams: { ok?: string; err?: string } }) {
  const s = await getSettings();
  const configured = await fapshiConfigured();
  const gpConfigured = !!process.env.PAYMENT_SERVICE_URL && !!process.env.PAYMENT_SERVICE_SECRET;
  const fapshiOn = s.fapshi_enabled === "true";

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Paiements"
        description="Choisissez les moyens de paiement proposés à vos clients. Un moyen désactivé n'apparaît pas au paiement."
      />
      <Flash ok={searchParams.ok} err={searchParams.err} />

      <form action={savePaymentSettingsAction} className="space-y-8">
        <Section title="Fapshi" description="MTN Mobile Money et Orange Money au Cameroun, via la page de paiement Fapshi.">
          <div className="card space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Pill tone={configured ? "green" : "amber"}>{configured ? "Clés détectées" : "Clés manquantes"}</Pill>
                <Pill tone={fapshiOn && configured ? "green" : "gray"}>{fapshiOn && configured ? "Actif pour les clients" : "Désactivé"}</Pill>
              </div>
              <label className="flex items-center gap-2.5 text-[13px] font-semibold">
                <input type="checkbox" name="fapshi_enabled" defaultChecked={fapshiOn} className="h-4 w-4 accent-[#C30B44]" />
                Activer Fapshi
              </label>
            </div>

            <div className="sm:max-w-xs">
              <label className="label" htmlFor="fapshi_mode">Environnement</label>
              <select id="fapshi_mode" name="fapshi_mode" defaultValue={s.fapshi_mode} className="input">
                <option value="sandbox">Test (sandbox) : aucun vrai argent</option>
                <option value="live">Production (live) : vrais paiements</option>
              </select>
              <p className="hint">Les clés doivent correspondre à l'environnement choisi.</p>
            </div>

            <ol className="space-y-3 rounded-lg bg-slate-50 p-4 text-[13px] leading-relaxed text-slate-600">
              <li>
                <span className="font-semibold text-slate-900">1. Clés API.</span> Dans les variables du service de paiement (dossier payment), ajoutez{" "}
                <code className="rounded bg-white px-1.5 py-0.5 text-[12px] ring-1 ring-slate-200">FAPSHI_API_USER</code> et{" "}
                <code className="rounded bg-white px-1.5 py-0.5 text-[12px] ring-1 ring-slate-200">FAPSHI_API_KEY</code>, puis redéployez le service. Elles ne sont jamais stockées dans la base.
              </li>
              <li>
                <span className="font-semibold text-slate-900">2. Webhook.</span> Dans le tableau de bord Fapshi, renseignez cette URL pour votre service :
                <code className="mt-1.5 block select-all break-all rounded bg-white px-2 py-1.5 text-[12px] ring-1 ring-slate-200">{SITE_URL}/api/webhooks/fapshi</code>
              </li>
              <li>
                <span className="font-semibold text-slate-900">3. Test.</span> Gardez « Test (sandbox) », activez Fapshi, faites un achat d'essai, puis passez en production quand tout est bon.
              </li>
            </ol>
          </div>
        </Section>

        <Section title="GeniusPay" description="Mobile Money et carte bancaire (Cameroun, Sénégal, Bénin, Gabon…).">
          <div className="card flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Pill tone={gpConfigured ? "green" : "amber"}>{gpConfigured ? "Service connecté" : "Service non configuré"}</Pill>
            </div>
            <label className="flex items-center gap-2.5 text-[13px] font-semibold">
              <input type="checkbox" name="geniuspay_enabled" defaultChecked={s.geniuspay_enabled === "true"} className="h-4 w-4 accent-[#C30B44]" />
              Activer GeniusPay
            </label>
          </div>
        </Section>

        <div className="flex justify-end">
          <button className="btn btn-primary">Enregistrer les réglages</button>
        </div>
      </form>

      <p className="mt-6 text-[12px] text-slate-500">
        Quand les deux moyens sont actifs, le client choisit au moment de payer. Fapshi n'est proposé qu'avec un numéro camerounais.
      </p>
    </div>
  );
}
