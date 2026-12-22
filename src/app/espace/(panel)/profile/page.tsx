import { PageHeader, Section } from "@/components/admin/ui";
import { Flash } from "@/components/Flash";
import { requireOrganizer } from "@/lib/organizer-auth";
import { changeOrgPasswordAction, saveOrgProfileAction } from "../../actions";

export const metadata = { title: "Mon profil" };

export default async function OrgProfilePage({ searchParams }: { searchParams: { ok?: string; err?: string } }) {
  const o = await requireOrganizer();
  return (
    <div className="max-w-4xl">
      <PageHeader title="Mon profil" description="Vos coordonnées et le numéro sur lequel Tick237 vous reverse vos ventes." />
      <Flash ok={searchParams.ok} err={searchParams.err} />
      <div className="space-y-8">
        <form action={saveOrgProfileAction} className="space-y-8">
          <Section title="Organisation" description="Le nom de l'organisation est affiché comme organisateur sur vos événements.">
            <div className="card grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="orgName">Nom de l'organisation</label>
                <input id="orgName" name="orgName" required defaultValue={o.orgName} className="input" />
              </div>
              <div>
                <label className="label" htmlFor="name">Votre nom</label>
                <input id="name" name="name" required defaultValue={o.name} className="input" />
              </div>
              <div>
                <label className="label" htmlFor="phone">Téléphone</label>
                <input id="phone" name="phone" required defaultValue={o.phone} className="input" />
              </div>
              <div>
                <label className="label">E-mail de connexion</label>
                <input value={o.email} readOnly className="input bg-slate-50 text-slate-500" />
              </div>
            </div>
          </Section>
          <Section title="Reversements" description="Nous vous reversons vos ventes (moins la commission) sur ce compte Mobile Money.">
            <div className="card grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="payoutMethod">Moyen</label>
                <select id="payoutMethod" name="payoutMethod" defaultValue={o.payoutMethod ?? ""} className="input">
                  <option value="">Choisir…</option>
                  <option>MTN Mobile Money</option>
                  <option>Orange Money</option>
                  <option>Autre</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="payoutNumber">Numéro</label>
                <input id="payoutNumber" name="payoutNumber" defaultValue={o.payoutNumber ?? ""} placeholder="6XX XX XX XX" className="input" />
              </div>
            </div>
          </Section>
          <div className="flex justify-end"><button className="btn btn-primary">Enregistrer</button></div>
        </form>

        <Section title="Mot de passe">
          <form action={changeOrgPasswordAction} className="card grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="current">Mot de passe actuel</label>
              <input id="current" name="current" type="password" required autoComplete="current-password" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="next">Nouveau mot de passe (8 caractères min.)</label>
              <input id="next" name="next" type="password" required minLength={8} autoComplete="new-password" className="input" />
            </div>
            <div className="sm:col-span-2 flex justify-end"><button className="btn btn-ghost">Changer le mot de passe</button></div>
          </form>
        </Section>
      </div>
    </div>
  );
}
