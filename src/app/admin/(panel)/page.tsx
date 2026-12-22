import Link from "next/link";
import { IconAlert, IconPlus } from "@/components/admin/icons";
import { EmptyState, PageHeader, Pill, StatCard } from "@/components/admin/ui";
import { resetStatsAction, restoreStatsAction } from "@/app/admin/actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { fcfa, formatDateTime } from "@/lib/format";
import { ORDER_STATUS } from "@/lib/labels";
import { releaseExpiredOrders } from "@/lib/orders";
import { enabledProviders, getSettings } from "@/lib/settings";

export const metadata = { title: "Tableau de bord" };

const DAYS = 14;
const TZ_OFFSET = 3600_000; // heure du Cameroun (UTC+1)

export default async function Dashboard({ searchParams }: { searchParams: { ok?: string; err?: string } }) {
  await releaseExpiredOrders();
  const { stats_reset_at } = await getSettings();
  const resetAt = stats_reset_at ? new Date(stats_reset_at) : null;
  const windowStart = new Date(Date.now() - DAYS * 24 * 3600_000);
  const since = resetAt && resetAt > windowStart ? resetAt : windowStart;
  // ventes prises en compte : uniquement celles payées après la dernière remise à zéro
  const counted = { status: "PAID" as const, ...(resetAt ? { paidAt: { gte: resetAt } } : {}) };
  const [paid, pending, refunds, events, recent, lastPaid, providers, commission, soldItems] = await Promise.all([
    db.order.aggregate({ where: counted, _sum: { total: true }, _count: true }),
    db.order.count({ where: { status: "PENDING" } }),
    db.order.count({ where: { status: "REFUND_REQUIRED" } }),
    db.event.findMany({ orderBy: { startsAt: "desc" }, take: 8, include: { ticketTypes: true } }),
    db.order.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { event: true } }),
    db.order.findMany({ where: { status: "PAID", paidAt: { gte: since } }, select: { total: true, paidAt: true } }),
    enabledProviders(),
    db.order.aggregate({ where: counted, _sum: { commissionAmount: true } }),
    db.orderItem.aggregate({ where: { order: counted }, _sum: { quantity: true } }),
  ]);
  const ticketsSold = soldItems._sum.quantity ?? 0;

  // ventes par jour sur les 14 derniers jours
  const buckets = Array.from({ length: DAYS }, (_, i) => {
    const d = new Date(Date.now() - (DAYS - 1 - i) * 24 * 3600_000 + TZ_OFFSET);
    return { key: d.toISOString().slice(0, 10), label: d.getUTCDate(), total: 0 };
  });
  for (const o of lastPaid) {
    if (!o.paidAt) continue;
    const key = new Date(o.paidAt.getTime() + TZ_OFFSET).toISOString().slice(0, 10);
    const b = buckets.find((x) => x.key === key);
    if (b) b.total += o.total;
  }
  const max = Math.max(1, ...buckets.map((b) => b.total));
  const weekTotal = buckets.reduce((s, b) => s + b.total, 0);

  return (
    <div className="space-y-7">
      <PageHeader
        title="Tableau de bord"
        description="Vos ventes et vos événements en un coup d'œil."
        actions={
          <>
            <form action={resetStatsAction}>
              <ConfirmButton
                type="submit"
                className="btn btn-danger"
                message="Remettre les statistiques à zéro ? Les commandes et les tickets sont conservés, et vous pourrez tout réafficher."
              >
                Supprimer les statistiques
              </ConfirmButton>
            </form>
            <Link href="/admin/events/new" className="btn btn-primary">
              <IconPlus className="h-4 w-4" /> Nouvel événement
            </Link>
          </>
        }
      />

      <Flash ok={searchParams.ok} err={searchParams.err} />

      {resetAt && (
        <form action={restoreStatsAction} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-[13px]">
          <span>Statistiques comptées depuis le {formatDateTime(resetAt)}.</span>
          <button className="font-semibold text-brand hover:underline">Tout réafficher</button>
        </form>
      )}

      {refunds > 0 && (
        <Link
          href="/admin/orders?status=REFUND_REQUIRED"
          className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-medium text-red-800 hover:bg-red-100/60"
        >
          <IconAlert className="h-5 w-5 shrink-0" />
          <span className="flex-1">
            {refunds} commande{refunds > 1 ? "s" : ""} à rembourser : paiement reçu après expiration, plus de places disponibles.
          </span>
          <span className="font-semibold">Voir</span>
        </Link>
      )}

      {!providers.geniuspay && !providers.fapshi && (
        <Link
          href="/admin/settings/payments"
          className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] font-medium text-amber-900 hover:bg-amber-100/60"
        >
          <IconAlert className="h-5 w-5 shrink-0" />
          <span className="flex-1">Aucun moyen de paiement n'est actif : vos clients ne peuvent pas payer.</span>
          <span className="font-semibold">Configurer</span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Chiffre d'affaires" value={fcfa(paid._sum.total ?? 0)} />
        <StatCard label="Commandes payées" value={String(paid._count)} />
        <StatCard label="Tickets vendus" value={String(ticketsSold)} />
        <StatCard label="Commission organisateurs" value={fcfa(commission._sum.commissionAmount ?? 0)} />
        <StatCard label="Paiements en attente" value={String(pending)} tone={pending > 0 ? "warn" : "default"} />
      </div>

      <section className="card">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[14px] font-semibold">Ventes des {DAYS} derniers jours</h2>
          <p className="text-[13px] text-slate-500">
            Total : <span className="font-semibold text-slate-900">{fcfa(weekTotal)}</span>
          </p>
        </div>
        <div className="mt-4 flex h-32 items-end gap-1.5" role="img" aria-label={`Ventes des ${DAYS} derniers jours : ${fcfa(weekTotal)}`}>
          {buckets.map((b) => (
            <div key={b.key} className="group flex h-full flex-1 flex-col justify-end" title={`${b.key} : ${fcfa(b.total)}`}>
              <div
                className={`w-full rounded-t ${b.total > 0 ? "bg-brand" : "bg-slate-200"}`}
                style={{ height: `${b.total > 0 ? Math.max(6, (b.total / max) * 100) : 3}%` }}
              />
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex gap-1.5 text-[10px] text-slate-400">
          {buckets.map((b) => (
            <span key={b.key} className="flex-1 text-center">
              {b.label}
            </span>
          ))}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-5">
        <section className="xl:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[14px] font-semibold">Événements</h2>
            <Link href="/admin/events" className="text-[13px] font-medium text-brand hover:underline">
              Tout voir
            </Link>
          </div>
          <div className="space-y-3">
            {events.length === 0 && (
              <div className="card p-0">
                <EmptyState title="Aucun événement">
                  <Link href="/admin/events/new" className="font-semibold text-brand">
                    Créer le premier
                  </Link>
                </EmptyState>
              </div>
            )}
            {events.map((e) => {
              const total = e.ticketTypes.reduce((a, t) => a + t.quantity, 0);
              const sold = e.ticketTypes.reduce((a, t) => a + t.sold, 0);
              const pct = total ? Math.round((sold / total) * 100) : 0;
              return (
                <Link key={e.id} href={`/admin/events/${e.id}`} className="card block transition hover:border-slate-300">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[13px] font-semibold leading-snug">{e.title}</p>
                    <Pill tone={e.published ? "green" : "gray"}>{e.published ? "Publié" : "Brouillon"}</Pill>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-2 flex justify-between text-[12px] text-slate-500">
                    <span>{formatDateTime(e.startsAt)}</span>
                    <span>
                      {sold} / {total} vendus
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="xl:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[14px] font-semibold">Dernières commandes</h2>
            <Link href="/admin/orders" className="text-[13px] font-medium text-brand hover:underline">
              Tout voir
            </Link>
          </div>
          <div className="card overflow-x-auto p-0">
            <table className="table-admin">
              <thead>
                <tr>
                  <th>Référence</th>
                  <th>Client</th>
                  <th>Total</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {recent.length === 0 && (
                  <tr>
                    <td colSpan={4}>
                      <EmptyState title="Aucune commande pour le moment" />
                    </td>
                  </tr>
                )}
                {recent.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link href={`/admin/orders/${o.id}`} className="font-semibold hover:text-brand">
                        {o.ref}
                      </Link>
                      <p className="max-w-[200px] truncate text-[12px] text-slate-500">{o.event.title}</p>
                    </td>
                    <td>
                      {o.customerName ?? "—"}
                      <p className="text-[12px] text-slate-500">{formatDateTime(o.createdAt)}</p>
                    </td>
                    <td className="whitespace-nowrap font-semibold">{fcfa(o.total)}</td>
                    <td>
                      <Pill tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Pill>
                    </td>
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
