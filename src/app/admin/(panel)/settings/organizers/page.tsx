import { PageHeader, Section } from "@/components/admin/ui";
import { Flash } from "@/components/Flash";
import { getSettings } from "@/lib/settings";
import { saveOrganizerSettingsAction } from "@/app/admin/actions";

export const metadata = { title: "Organisateurs et commission" };
export const dynamic = "force-dynamic";

export default async function OrganizerSettingsPage({ searchParams }: { searchParams: { ok?: string; err?: string } }) {
  const s = await getSettings();
  return (
    <div className="max-w-4xl">
      <PageHeader title="Organisateurs et commission" description="Règles appliquées aux organisateurs qui vendent leurs tickets sur Tick237." />
      <Flash ok={searchParams.ok} err={searchParams.err} />
      <form action={saveOrganizerSettingsAction} className="space-y-8">
        <Section title="Commission" description="Pourcentage du prix des tickets conservé par Tick237. Vous pouvez fixer un taux différent pour un organisateur depuis sa fiche.">
          <div className="card sm:max-w-xs">
            <label className="label" htmlFor="commission_default">Commission par défaut (%)</label>
            <input id="commission_default" name="commission_default" type="number" min={0} max={100} step={1} required defaultValue={s.commission_default} className="input" />
            <p className="hint">Le taux est figé au moment de chaque vente : le changer ne modifie pas les ventes passées.</p>
          </div>
        </Section>
        <Section title="Inscriptions">
          <div className="card space-y-3 text-[13px] font-medium">
            <label className="flex items-center gap-2.5"><input type="checkbox" name="organizers_open" defaultChecked={s.organizers_open === "true"} className="h-4 w-4 accent-[#C30B44]" /> Inscriptions ouvertes</label>
            <label className="flex items-center gap-2.5"><input type="checkbox" name="organizers_auto_approve" defaultChecked={s.organizers_auto_approve === "true"} className="h-4 w-4 accent-[#C30B44]" /> Activer les comptes automatiquement (sinon, je les valide un par un)</label>
            <label className="flex items-center gap-2.5"><input type="checkbox" name="organizers_review_events" defaultChecked={s.organizers_review_events === "true"} className="h-4 w-4 accent-[#C30B44]" /> Valider chaque événement avant publication</label>
          </div>
        </Section>
        <div className="flex justify-end"><button className="btn btn-primary">Enregistrer</button></div>
      </form>
    </div>
  );
}
