import Link from "next/link";
import { EmptyState, PageHeader, StatCard } from "@/components/admin/ui";
import { effectiveRate, organizerBalance } from "@/lib/commission";
import { db } from "@/lib/db";
import { fcfa, formatDateTime } from "@/lib/format";
import { requireOrganizer } from "@/lib/organizer-auth";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Reversements" };

export default async function OrgPayoutsPage() {
  const o = await requireOrganizer();
  const [b, payouts, settings] = await Promise.all([
    organizerBalance(o.id),
    db.payout.findMany({ where: { organizerId: o.id }, orderBy: { paidAt: "desc" } }),
    getSettings(),
  ]);
  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Reversements"
        description={`Les paiements de vos clients arrivent chez Tick237, qui vous reverse le montant des ventes après une commission de ${effectiveRate(o.commissionRate, settings)} %.`}
      />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Ventes" value={fcfa(b.gross)} />
        <StatCard label="Commission" value={fcfa(b.commission)} />
        <StatCard label="Déjà reversé" value={fcfa(b.paidOut)} />
        <StatCard label="Reste à recevoir" value={fcfa(b.balance)} tone={b.balance > 0 ? "warn" : "default"} />
      </div>
      <p className="mb-6 text-[13px] text-slate-600">
        Reversement sur :{" "}
        {o.payoutNumber ? <strong>{o.payoutMethod ?? "Mobile Money"} · {o.payoutNumber}</strong> : <em>non renseigné</em>}{" "}
        <Link href="/espace/profile" className="font-semibold text-brand hover:underline">Modifier</Link>
      </p>
      <div className="card overflow-x-auto p-0">
        <table className="table-admin">
          <thead><tr><th>Date</th><th>Montant</th><th>Moyen</th><th>Référence</th></tr></thead>
          <tbody>
            {payouts.length === 0 && <tr><td colSpan={4}><EmptyState title="Aucun reversement pour le moment" /></td></tr>}
            {payouts.map((p) => (
              <tr key={p.id}>
                <td className="whitespace-nowrap">{formatDateTime(p.paidAt)}</td>
                <td className="whitespace-nowrap font-semibold">{fcfa(p.amount)}</td>
                <td>{p.method ?? "—"}</td>
                <td>{p.reference ?? "—"}{p.note && <p className="text-[12px] text-slate-500">{p.note}</p>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
