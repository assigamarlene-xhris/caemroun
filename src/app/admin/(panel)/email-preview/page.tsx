import Link from "next/link";
import { PageHeader, Pill } from "@/components/admin/ui";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { ORDER_STATUS } from "@/lib/labels";
import { mailConfigured } from "@/lib/mail";
import { previewTicketEmail } from "@/lib/ticket-email";
import { sendPreviewEmailAction } from "@/app/admin/actions";
import { PreviewFrame } from "./PreviewFrame";

export const metadata = { title: "Aperçu des e-mails" };
export const dynamic = "force-dynamic";

export default async function EmailPreviewPage({ searchParams }: { searchParams: { event?: string; order?: string; ok?: string; err?: string } }) {
  const [events, orders] = await Promise.all([
    db.event.findMany({ orderBy: { startsAt: "desc" }, select: { id: true, title: true } }),
    db.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      select: { id: true, ref: true, status: true, customerName: true, createdAt: true, event: { select: { title: true } } },
    }),
  ]);
  const eventId = searchParams.event;
  const orderId = searchParams.order;
  const preview = orderId || eventId ? await previewTicketEmail({ orderId, eventId }) : null;
  const query = orderId ? `order=${encodeURIComponent(orderId)}` : eventId ? `event=${encodeURIComponent(eventId)}` : "";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Aperçu des e-mails"
        description="Voyez exactement ce que recevra un client, pour n'importe quel événement ou n'importe quelle commande, même en attente. Rien n'est envoyé au client."
      />
      <Flash ok={searchParams.ok} err={searchParams.err} />

      <div className="grid gap-6 xl:grid-cols-[320px_1fr]">
        <aside className="space-y-5">
          <form className="card space-y-3" method="get">
            <label className="label" htmlFor="event">Événement quelconque</label>
            <select id="event" name="event" defaultValue={eventId ?? ""} className="input">
              <option value="">Choisir un événement…</option>
              {events.map((e) => (
                <option key={e.id} value={e.id}>{e.title}</option>
              ))}
            </select>
            <p className="hint">Billets d'exemple : un par catégorie de l'événement.</p>
            <button className="btn btn-primary w-full">Voir l'aperçu</button>
          </form>

          <div className="card p-0">
            <p className="border-b border-slate-100 px-4 py-3 text-[13px] font-semibold">Ou une commande réelle</p>
            <ul className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto">
              {orders.length === 0 && <li className="px-4 py-5 text-center text-[13px] text-slate-500">Aucune commande.</li>}
              {orders.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/email-preview?order=${o.id}`} className={`block px-4 py-2.5 text-[13px] hover:bg-slate-50 ${orderId === o.id ? "bg-slate-50" : ""}`}>
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{o.ref}</span>
                      <Pill tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Pill>
                    </span>
                    <span className="block truncate text-[12px] text-slate-500">{o.event.title}</span>
                    <span className="block text-[12px] text-slate-500">{o.customerName ?? "—"} · {formatDateTime(o.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <section className="min-w-0">
          {!preview ? (
            <div className="card px-6 py-16 text-center text-[13px] text-slate-500">Choisissez un événement ou une commande pour voir l'e-mail.</div>
          ) : (
            <div className="space-y-4">
              <div className="card space-y-1 text-[13px]">
                <p>
                  <span className="text-slate-500">Objet :</span> <strong>{preview.subject}</strong>
                </p>
                {preview.simulated && (
                  <p className="text-amber-700">
                    Les tickets ne sont pas encore émis : les billets affichés sont des exemples (codes « APERCU »). À la confirmation du paiement, le client reçoit ses vrais codes et QR codes.
                  </p>
                )}
                {preview.to && <p><span className="text-slate-500">Destinataire de la commande :</span> {preview.to}</p>}
              </div>

              <PreviewFrame src={`/admin/email-preview/render?${query}`} />

              <form action={sendPreviewEmailAction} className="card flex flex-wrap items-end gap-3">
                <input type="hidden" name="order" value={orderId ?? ""} />
                <input type="hidden" name="event" value={eventId ?? ""} />
                <div className="min-w-[220px] flex-1">
                  <label className="label" htmlFor="to">Recevoir cet aperçu dans ma boîte mail</label>
                  <input id="to" name="to" type="email" required placeholder="vous@exemple.com" className="input" />
                </div>
                <button className="btn btn-ghost" disabled={!mailConfigured()}>Envoyer l'aperçu</button>
              </form>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
