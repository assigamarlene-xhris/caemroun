import { PageHeader, Pill, Section } from "@/components/admin/ui";
import { Flash } from "@/components/Flash";
import { mailConfigured, mailFrom } from "@/lib/mail";
import { sendTestEmailAction } from "@/app/admin/actions";

export const metadata = { title: "E-mails" };
export const dynamic = "force-dynamic";

const VARS: [string, string, boolean][] = [
  ["SMTP_HOST", "smtp.hostinger.com", !!process.env.SMTP_HOST],
  ["SMTP_PORT", "465", !!process.env.SMTP_PORT],
  ["SMTP_USER", "l'adresse complète, ex. billets@tikafrik.store", !!process.env.SMTP_USER],
  ["SMTP_PASS", "le mot de passe de cette boîte mail", !!process.env.SMTP_PASS],
  ["MAIL_FROM", "optionnel, ex. Tick237 <billets@tikafrik.store>", !!process.env.MAIL_FROM],
];

export default function EmailSettingsPage({ searchParams }: { searchParams: { ok?: string; err?: string } }) {
  const ok = mailConfigured();
  return (
    <div className="max-w-4xl">
      <PageHeader
        title="E-mails"
        description="Après chaque paiement confirmé, le client reçoit automatiquement un e-mail avec ses tickets : numéro, identifiant unique et QR code."
      />
      <Flash ok={searchParams.ok} err={searchParams.err} />

      <div className="space-y-8">
        <Section title="Connexion SMTP" description="Boîte mail professionnelle créée chez Hostinger pour le domaine tikafrik.store.">
          <div className="card space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone={ok ? "green" : "amber"}>{ok ? "Configuré" : "Non configuré"}</Pill>
              {ok && <span className="text-[13px] text-slate-500">Expéditeur : {mailFrom()}</span>}
            </div>
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-[13px]">
              {VARS.map(([name, hint, set]) => (
                <li key={name} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <div>
                    <code className="font-semibold">{name}</code>
                    <span className="ml-2 text-slate-500">{hint}</span>
                  </div>
                  <Pill tone={set ? "green" : "gray"}>{set ? "Défini" : "Absent"}</Pill>
                </li>
              ))}
            </ul>
            <p className="hint">Ajoutez ces variables dans Vercel (Settings → Environment Variables), puis redéployez. Le mot de passe n'est jamais stocké dans la base.</p>
          </div>
        </Section>

        <Section title="Envoyer un test" description="Vérifiez que la connexion fonctionne avant la première vraie vente.">
          <form action={sendTestEmailAction} className="card flex flex-wrap items-end gap-3">
            <div className="min-w-[220px] flex-1">
              <label className="label" htmlFor="to">Adresse de destination</label>
              <input id="to" name="to" type="email" required placeholder="vous@exemple.com" className="input" />
            </div>
            <button className="btn btn-primary" disabled={!ok}>Envoyer un test</button>
          </form>
        </Section>
      </div>
    </div>
  );
}
