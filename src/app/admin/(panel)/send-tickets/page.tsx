import Link from "next/link";
import { EmptyState, PageHeader, Pill } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { fcfa, formatDateTime } from "@/lib/format";
import { mailConfigured } from "@/lib/mail";
import { MANUAL_NOTE_PREFIX } from "@/lib/manual-tickets";
import { releaseExpiredOrders, remaining } from "@/lib/orders";
import { SendTicketForm, type FormEventOption } from "./SendTicketForm";

export const metadata = { title: "Envoyer un billet" };
export const dynamic = "force-dynamic";

export default async function SendTicketsPage() {
  await releaseExpiredOrders(); // libère les réservations expirées pour que les places restantes soient justes
  const [events, recent] = await Promise.all([
    db.event.findMany({
      orderBy: { startsAt: "desc" },
      include: { ticketTypes: { orderBy: [{ position: "asc" }, { price: "asc" }] } },
    }),
    db.order.findMany({
      where: { adminNote: { startsWith: MANUAL_NOTE_PREFIX } },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { event: { select: { title: true } }, items: true },
    }),
  ]);

  // événements à venir d'abord (le plus proche en premier), puis les événements passés
  const now = Date.now();
  const isPast = (d: Date) => d.getTime() + 12 * 3600_000 < now;
  const sorted = [...events].sort((a, b) => {
    const pa = isPast(a.startsAt);
    const pb = isPast(b.startsAt);
    if (pa !== pb) return pa ? 1 : -1;
    return pa ? b.startsAt.getTime() - a.startsAt.getTime() : a.startsAt.getTime() - b.startsAt.getTime();
  });
  const options: FormEventOption[] = sorted.map((e) => ({
    id: e.id,
    title: e.title,
    dateLabel: formatDateTime(e.startsAt),
    note: isPast(e.startsAt) ? "terminé" : !e.published ? "brouillon" : "",
    ticketTypes: e.ticketTypes.map((t) => ({ id: t.id, name: t.name, price: t.price, remaining: remaining(t), active: t.active })),
  }));
  const mailReady = mailConfigured();

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Envoyer un billet"
        description="Pour un client qui a payé sans passer par le site (espèces, Mobile Money direct…) : choisissez l'événement, saisissez son e-mail et il reçoit son billet avec son QR code. Le billet est enregistré comme une vente, donc reconnu au contrôle d'entrée."
      />

      {!mailReady && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-[13px] font-medium text-amber-900">
          L'envoi d'e-mails n'est pas configuré (variables SMTP_HOST, SMTP_USER, SMTP_PASS). Voir{" "}
          <Link href="/admin/settings/email" className="font-semibold underline">
            Paramètres › E-mails
          </Link>
          .
        </p>
      )}

      <SendTicketForm events={options} mailReady={mailReady} />

      <section>
        <h2 className="mb-3 text-[14px] font-semibold">Derniers envois manuels</h2>
        <div className="card overflow-x-auto p-0">
          <table className="table-admin">
            <thead>
              <tr>
                <th>Client</th>
                <th>Événement</th>
                <th>Billets</th>
                <th>E-mail</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {recent.length === 0 && (
                <tr>
                  <td colSpan={5}>
                    <EmptyState title="Aucun envoi pour le moment" />
                  </td>
                </tr>
              )}
              {recent.map((o) => (
                <tr key={o.id}>
                  <td>
                    {o.customerEmail}
                    <p className="text-[12px] text-slate-500">
                      {o.customerName ? `${o.customerName} · ` : ""}
                      {formatDateTime(o.createdAt)}
                    </p>
                  </td>
                  <td className="max-w-[200px] truncate">{o.event.title}</td>
                  <td>
                    {o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                    <p className="text-[12px] text-slate-500">{fcfa(o.total)}</p>
                  </td>
                  <td>{o.emailSentAt ? <Pill tone="green">Envoyé</Pill> : <Pill tone="amber">Non envoyé</Pill>}</td>
                  <td className="text-right">
                    <Link href={`/admin/orders/${o.id}`} className="font-semibold text-brand hover:underline">
                      Voir
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="hint">« Voir » ouvre la commande : vous pouvez y renvoyer l'e-mail si le client ne l'a pas reçu.</p>
      </section>
    </div>
  );
}
