import Link from "next/link";
import { IconAlert, IconPlus } from "@/components/admin/icons";
import { EmptyState, PageHeader, Pill, StatCard } from "@/components/admin/ui";
import { Flash } from "@/components/Flash";
import { effectiveRate, organizerBalance } from "@/lib/commission";
import { db } from "@/lib/db";
import { fcfa, formatDateTime } from "@/lib/format";
import { requireOrganizer } from "@/lib/organizer-auth";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Tableau de bord" };

export default async function OrganizerDashboard({ searchParams }: { searchParams: { ok?: string; err?: string } }) {
  const o = await requireOrganizer();
  const [b, settings, events, recent] = await Promise.all([
    organizerBalance(o.id),
    getSettings(),
    db.event.findMany({ where: { organizerId: o.id }, orderBy: { startsAt: "desc" }, take: 6, include: { ticketTypes: true } }),
    db.order.findMany({
      where: { status: "PAID", event: { organizerId: o.id } },
      orderBy: { paidAt: "desc" },
      take: 6,
      include: { event: true, tickets: { select: { id: true } } },
    }),
  ]);
  const rate = effectiveRate(o.commissionRate, settings);

  return (
    <div className="space-y-7">
      <PageHeader
        title={`Bonjour ${o.name.split(" ")[0]}`}
        description={`Vos ventes et ce qui vous sera reversé. Commission Tick237 : ${rate} % du prix des tickets vendus.`}
        actions={
          <Link href="/espace/events/new" className="btn btn-primary">
            <IconPlus className="h-4 w-4" /> Nouvel événement
          </Link>
        }
      />
      <Flash ok={searchParams.ok} err={searchParams.err} />

      {!o.payoutNumber && (
        <Link href="/espace/profile" className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] font-medium text-amber-900 hover:bg-amber-100/60">
          <IconAlert className="h-5 w-5 shrink-0" />
          <span className="flex-1">Ajoutez votre numéro Mobile Money pour recevoir vos reversements.</span>
          <span className="font-semibold">Compléter</span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Ventes" value={fcfa(b.gross)} hint={`${b.tickets} ticket${b.tickets > 1 ? "s" : ""} vendu${b.tickets > 1 ? "s" : ""}`} />
        <StatCard label="Commission Tick237" value={fcfa(b.commission)} />
        <StatCard label="Vous revient" value={fcfa(b.net)} />
        <StatCard label="Reste à recevoir" value={fcfa(b.balance)} hint={`Déjà reversé : ${fcfa(b.paidOut)}`} tone={b.balance > 0 ? "warn" : "default"} />
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        <section className="xl:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[14px] font-semibold">Mes événements</h2>
            <Link href="/espace/events" className="text-[13px] font-medium text-brand hover:underline">Tout voir</Link>
          </div>
          <div className="space-y-3">
            {events.length === 0 && (
              <div className="card p-0">
                <EmptyState title="Aucun événement">
                  <Link href="/espace/events/new" className="font-semibold text-brand">Créer le premier</Link>
                </EmptyState>
              </div>
            )}
            {events.map((e) => {
              const total = e.ticketTypes.reduce((a, t) => a + t.quantity, 0);
              const sold = e.ticketTypes.reduce((a, t) => a + t.sold, 0);
              const pct = total ? Math.round((sold / total) * 100) : 0;
              return (
                <Link key={e.id} href={`/espace/events/${e.id}`} className="card block transition hover:border-slate-300">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[13px] font-semibold leading-snug">{e.title}</p>
                    {e.published ? <Pill tone="green">Publié</Pill> : e.submittedAt ? <Pill tone="amber">En validation</Pill> : <Pill>Brouillon</Pill>}
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-2 flex justify-between text-[12px] text-slate-500">
                    <span>{formatDateTime(e.startsAt)}</span>
                    <span>{sold} / {total} vendus</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="xl:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[14px] font-semibold">Dernières ventes</h2>
            <Link href="/espace/orders" className="text-[13px] font-medium text-brand hover:underline">Tout voir</Link>
          </div>
          <div className="card overflow-x-auto p-0">
            <table className="table-admin">
              <thead>
                <tr><th>Commande</th><th>Tickets</th><th>Montant</th><th>Vous revient</th></tr>
              </thead>
              <tbody>
                {recent.length === 0 && (
                  <tr><td colSpan={4}><EmptyState title="Aucune vente pour le moment" /></td></tr>
                )}
                {recent.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <span className="font-semibold">{r.ref}</span>
                      <p className="max-w-[200px] truncate text-[12px] text-slate-500">{r.event.title}</p>
                    </td>
                    <td>{r.tickets.length}</td>
                    <td className="whitespace-nowrap">{fcfa(r.total)}</td>
                    <td className="whitespace-nowrap font-semibold">{fcfa(r.total - r.commissionAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
