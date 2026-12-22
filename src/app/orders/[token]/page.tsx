import { SiteHeader } from "@/components/SiteHeader";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/env";
import { fcfa, formatEventDate } from "@/lib/format";
import { releaseExpiredOrders, syncOrderPayment } from "@/lib/orders";
import { Check } from "@/components/icons";
import { OrderPoller } from "./OrderPoller";
import { PrintButton } from "./PrintButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mes tickets", robots: { index: false } };

async function load(token: string) {
  return db.order.findUnique({
    where: { token },
    include: {
      event: true,
      payments: { orderBy: { createdAt: "desc" } },
      tickets: { include: { ticketType: true }, orderBy: { createdAt: "asc" } },
    },
  });
}

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: { token: string };
  searchParams: { payment?: string };
}) {
  await releaseExpiredOrders();
  let order = await load(params.token);
  if (!order) notFound();

  // Au retour de la page de paiement, on vérifie directement auprès de GeniusPay
  if (order.status === "PENDING" && order.payments.length > 0) {
    await syncOrderPayment(order.id);
    order = (await load(params.token))!;
  }

  if (order.status === "PENDING" && order.payments.length === 0) redirect(`/checkout/${order.token}`);

  /* ── Payée : tickets ── */
  if (order.status === "PAID") {
    const qrs = await Promise.all(
      order.tickets.map((t) => QRCode.toDataURL(t.code, { margin: 1, width: 360, errorCorrectionLevel: "M" })),
    );
    const link = `${SITE_URL}/orders/${order.token}`;
    const wa = `https://wa.me/?text=${encodeURIComponent(`Mes tickets pour ${order.event.title} : ${link}`)}`;

    return (
      <div className="min-h-screen bg-[#F6F7F8] pb-16">
        <SiteHeader />
        <div className="mx-auto max-w-xl px-4 pt-8">
          <div className="rounded-3xl bg-white p-6 text-center shadow-card print:shadow-none">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-green-100 text-green-700">
              <Check className="h-8 w-8" />
            </span>
            <h1 className="mt-3 text-[20px] font-extrabold">
              {order.total > 0 ? "Paiement confirmé" : "Commande confirmée"}
            </h1>
            <p className="mt-1 text-gray-500">
              Commande <strong className="text-ink">{order.ref}</strong>
              {order.total > 0 && <> · {fcfa(order.total)}</>}
            </p>
            <p className="mt-2 text-sm text-gray-500">
              Présentez le QR code de chaque ticket à l'entrée. Gardez cette page ou faites une capture d'écran.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2 print:hidden">
              <PrintButton />
              <a href={wa} target="_blank" rel="noreferrer" className="rounded-full border-2 border-gray-200 px-5 py-2.5 text-[13px] font-bold">
                Envoyer le lien sur WhatsApp
              </a>
            </div>
            <Link href="/compte" className="mt-3 inline-block py-2 text-[13px] font-semibold text-brand print:hidden">
              Retrouver mes billets avec un compte
            </Link>
          </div>

          <div className="mt-5 space-y-5">
            {order.tickets.map((t, i) => (
              <article key={t.id} className="overflow-hidden rounded-3xl bg-white shadow-card print:break-inside-avoid print:shadow-none">
                <div className="bg-brand px-5 py-3 text-white">
                  <p className="text-[12px] font-semibold opacity-90">
                    Ticket {i + 1} / {order.tickets.length}
                  </p>
                  <h2 className="text-[16px] font-extrabold uppercase leading-snug">{order.event.title}</h2>
                </div>
                <div className="flex items-center gap-4 p-5">
                  <div className="min-w-0 flex-1 space-y-1 text-[13px]">
                    <p className="text-[18px] font-extrabold uppercase">{t.ticketType.name}</p>
                    <p className="text-gray-600">{formatEventDate(order.event.startsAt)}</p>
                    <p className="text-gray-600">
                      {order.event.venue}, {order.event.city}
                    </p>
                    {order.customerName && <p className="pt-1 font-semibold">{order.customerName}</p>}
                    <p className="pt-1 font-mono text-[13px] tracking-wider text-gray-500">{t.code}</p>
                    {t.usedAt && <p className="font-bold text-brand">Ticket déjà scanné</p>}
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qrs[i]} alt={`QR code du ticket ${t.code}`} className="h-36 w-36 shrink-0" />
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* ── Autres états ── */
  const last = order.payments[0];
  const failed = searchParams.payment === "failed" || (last && ["failed", "cancelled", "expired"].includes(last.status));

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="grid place-items-center px-6 py-16">
      <div className="w-full max-w-md text-center">
        {order.status === "PENDING" && !failed && <OrderPoller token={order.token} />}

        {order.status === "PENDING" && failed && (
          <>
            <h1 className="text-[20px] font-extrabold">Le paiement n'a pas abouti</h1>
            <p className="mt-2 text-mute">
              Aucun montant n'a été débité, ou il vous sera remboursé. Vos tickets restent réservés quelques minutes : vous pouvez réessayer.
            </p>
            <Link href={`/checkout/${order.token}`} className="mt-6 inline-block rounded-full bg-brand px-8 py-3.5 text-[15px] font-bold text-white">
              Réessayer le paiement
            </Link>
            <OrderPoller token={order.token} silent />
          </>
        )}

        {(order.status === "EXPIRED" || order.status === "CANCELLED") && (
          <>
            <h1 className="text-[20px] font-extrabold">Commande expirée</h1>
            <p className="mt-2 text-mute">
              Le temps de réservation est écoulé et les tickets ont été remis en vente. Si vous avez été débité, contactez-nous avec la référence{" "}
              <strong className="text-ink">{order.ref}</strong>.
            </p>
            <Link href={`/events/${order.event.slug}`} className="mt-6 inline-block rounded-full bg-brand px-8 py-3.5 text-[15px] font-bold text-white">
              Retour à l'événement
            </Link>
          </>
        )}

        {order.status === "REFUND_REQUIRED" && (
          <>
            <h1 className="text-[20px] font-extrabold">Paiement reçu, mais plus de places</h1>
            <p className="mt-2 text-mute">
              Votre paiement est arrivé après la fin du temps de réservation et les tickets ont été vendus entre-temps. Vous serez remboursé : contactez-nous avec la référence{" "}
              <strong className="text-ink">{order.ref}</strong>.
            </p>
          </>
        )}
      </div>
      </div>
    </div>
  );
}
