import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader, Pill } from "@/components/admin/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Flash } from "@/components/Flash";
import { SITE_URL } from "@/lib/env";
import { db } from "@/lib/db";
import { fcfa, formatDateTime } from "@/lib/format";
import { ORDER_STATUS, PROVIDER_LABEL } from "@/lib/labels";
import { cancelOrderAction, deleteOrderAction, markPaidAction, recheckPaymentAction, resendTicketsEmailAction } from "@/app/admin/actions";

export const metadata = { title: "Commande" };

export default async function OrderDetail({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { ok?: string; err?: string };
}) {
  const o = await db.order.findUnique({
    where: { id: params.id },
    include: {
      event: true,
      coupon: true,
      items: true,
      payments: { orderBy: { createdAt: "desc" } },
      tickets: { include: { ticketType: true }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!o) notFound();
  const st = ORDER_STATUS[o.status];
  const canAct = o.status !== "PAID";

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title={`Commande ${o.ref}`}
        back={<Link href="/admin/orders" className="font-medium text-slate-500 hover:text-brand">← Commandes</Link>}
        actions={
          <>
            <Pill tone={st.tone}>{st.label}</Pill>
            <Link href={`/admin/receipt/${o.id}`} className="btn btn-ghost">Reçu</Link>
            <Link href={`/admin/email-preview?order=${o.id}`} className="btn btn-ghost">Voir l'e-mail de cette commande</Link>
          </>
        }
      />

      <Flash ok={searchParams.ok} err={searchParams.err} />
      {o.adminNote && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">{o.adminNote}</p>}

      <div className="grid gap-5 md:grid-cols-2">
        <section className="card space-y-1.5 text-[13px]">
          <h2 className="mb-2 text-[14px] font-semibold">Client</h2>
          <p><span className="text-mute">Nom :</span> {o.customerName ?? "—"}</p>
          <p><span className="text-mute">E-mail :</span> {o.customerEmail ?? "—"}</p>
          <p><span className="text-mute">Téléphone :</span> {o.customerPhone ?? "—"}</p>
          <p><span className="text-mute">Pays :</span> {o.country ?? "—"}</p>
          <p><span className="text-mute">Créée :</span> {formatDateTime(o.createdAt)}</p>
          {o.paidAt && <p><span className="text-mute">Payée :</span> {formatDateTime(o.paidAt)}</p>}
          {o.status === "PENDING" && <p><span className="text-mute">Réservation jusqu'à :</span> {formatDateTime(o.expiresAt)}</p>}
        </section>

        <section className="card text-[13px]">
          <h2 className="mb-2 text-[14px] font-semibold">{o.event.title}</h2>
          <ul className="space-y-1">
            {o.items.map((i) => (
              <li key={i.id} className="flex justify-between"><span>{i.quantity} × {i.name}</span><span>{fcfa(i.quantity * i.unitPrice)}</span></li>
            ))}
          </ul>
          {o.discount > 0 && (
            <p className="mt-2 flex justify-between text-green-700"><span>Coupon {o.coupon?.code}</span><span>− {fcfa(o.discount)}</span></p>
          )}
          <p className="mt-3 flex justify-between border-t border-gray-100 pt-3 text-base font-extrabold"><span>Total</span><span className="text-brand">{fcfa(o.total)}</span></p>
          <p className="mt-3 text-xs text-mute">
            Page client : <a className="font-bold text-brand" href={`${SITE_URL}/orders/${o.token}`} target="_blank" rel="noreferrer">ouvrir les tickets ↗</a>
          </p>
          {o.status === "PAID" && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
              <span className="text-slate-600">
                {!o.customerEmail
                  ? "Pas d'adresse e-mail pour cette commande."
                  : o.emailSentAt
                    ? `E-mail des tickets envoyé le ${formatDateTime(o.emailSentAt)} à ${o.customerEmail}`
                    : `E-mail des tickets pas encore envoyé à ${o.customerEmail}`}
              </span>
              {o.customerEmail && (
                <form action={resendTicketsEmailAction}>
                  <input type="hidden" name="id" value={o.id} />
                  <button className="font-semibold text-brand hover:underline">{o.emailSentAt ? "Renvoyer" : "Envoyer maintenant"}</button>
                </form>
              )}
            </div>
          )}
        </section>
      </div>

      <section className="card">
        <h2 className="mb-3 text-[14px] font-semibold">Paiements</h2>
        {o.payments.length === 0 ? (
          <p className="text-sm text-mute">Aucune tentative de paiement.</p>
        ) : (
          <table className="w-full text-[13px]">
            <tbody>
              {o.payments.map((p) => (
                <tr key={p.id} className="border-b border-gray-100 last:border-0">
                  <td className="py-2 font-mono text-xs">{p.reference}</td>
                  <td className="py-2">{PROVIDER_LABEL[p.provider] ?? p.provider} · {p.method}</td>
                  <td className="py-2">{fcfa(p.amount)}</td>
                  <td className="py-2 font-bold">{p.status}</td>
                  <td className="py-2 text-right text-mute">{formatDateTime(p.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {canAct && (
          <div className="mt-4 space-y-4 border-t border-gray-100 pt-4">
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-4">
              <h3 className="text-[14px] font-semibold text-amber-950">Confirmer le paiement manuellement</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-amber-900/80">
                À utiliser si le client a payé mais que la commande reste en attente (paiement reçu hors du site, retard du prestataire…). Vérifiez d'abord que l'argent est bien arrivé : les tickets sont générés et le client reçoit son e-mail.
              </p>
              <form action={markPaidAction} className="mt-3 space-y-3">
                <input type="hidden" name="id" value={o.id} />
                <input type="hidden" name="emailChoice" value="1" />
                <div>
                  <label className="label" htmlFor="reference">Référence de la transaction (reçu Mobile Money, SMS…), facultatif</label>
                  <input id="reference" name="reference" maxLength={100} className="input" />
                </div>
                <label className="flex items-center gap-2 text-[13px] font-medium">
                  <input type="checkbox" name="sendEmail" defaultChecked className="h-4 w-4 accent-[#C30B44]" />
                  Envoyer l'e-mail avec les tickets au client{o.customerEmail ? ` (${o.customerEmail})` : " : aucune adresse e-mail sur cette commande"}
                </label>
                <ConfirmButton message="Confirmer que le paiement a bien été reçu ? Les tickets seront générés." className="btn btn-primary">
                  Confirmer le paiement et générer les tickets
                </ConfirmButton>
              </form>
            </div>
            <div className="flex flex-wrap gap-3">
              {o.payments.length > 0 && (
                <form action={recheckPaymentAction}>
                  <input type="hidden" name="id" value={o.id} />
                  <button className="btn btn-ghost">Revérifier le paiement chez le prestataire</button>
                </form>
              )}
              {o.status === "PENDING" && (
                <form action={cancelOrderAction}>
                  <input type="hidden" name="id" value={o.id} />
                  <ConfirmButton message="Annuler cette commande et remettre les places en vente ?" className="btn btn-danger">
                    Annuler la commande
                  </ConfirmButton>
                </form>
              )}
            </div>
          </div>
        )}
      </section>

      {o.tickets.length > 0 && (
        <section className="card">
          <h2 className="mb-3 text-[14px] font-semibold">Tickets ({o.tickets.length})</h2>
          <table className="w-full text-[13px]">
            <tbody>
              {o.tickets.map((t) => (
                <tr key={t.id} className="border-b border-gray-100 last:border-0">
                  <td className="py-2 font-mono text-xs">{t.code}</td>
                  <td className="py-2 font-bold">{t.ticketType.name}</td>
                  <td className="py-2 text-right">{t.usedAt ? `Scanné le ${formatDateTime(t.usedAt)}` : "Non utilisé"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="card border-red-200">
        <h2 className="text-[14px] font-semibold text-red-800">Supprimer cette transaction</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
          La commande disparaît <strong>définitivement</strong>, avec ses {o.tickets.length} ticket{o.tickets.length > 1 ? "s" : ""} (leurs QR codes ne seront plus valables), ses paiements enregistrés
          et sa place dans les statistiques{o.status === "PAID" ? " et le chiffre d'affaires" : ""}. {o.status === "PAID" || o.status === "PENDING" ? "Les places sont remises en vente. " : ""}
          Cela ne rembourse pas le client{o.status === "PAID" ? " : remboursez-le d'abord si nécessaire" : ""}. Impossible à annuler.
        </p>
        <form action={deleteOrderAction} className="mt-3 space-y-3">
          <input type="hidden" name="id" value={o.id} />
          <div>
            <label className="label" htmlFor="confirm">Pour confirmer, saisissez la référence <span className="font-mono font-bold text-slate-900">{o.ref}</span></label>
            <input id="confirm" name="confirm" required autoComplete="off" autoCapitalize="characters" placeholder={o.ref} className="input font-mono" />
          </div>
          <button className="btn btn-danger w-full sm:w-auto">Supprimer définitivement</button>
        </form>
      </section>
    </div>
  );
}
