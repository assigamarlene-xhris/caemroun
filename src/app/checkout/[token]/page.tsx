import { SiteMenu } from "@/components/SiteMenu";
import { getCustomer } from "@/lib/customer-auth";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { formatShortDate } from "@/lib/format";
import { releaseExpiredOrders } from "@/lib/orders";
import { enabledProviders } from "@/lib/settings";
import { CheckoutView } from "./CheckoutView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Récapitulatif de commande", robots: { index: false } };

export default async function CheckoutPage({ params }: { params: { token: string } }) {
  await releaseExpiredOrders();
  const order = await db.order.findUnique({
    where: { token: params.token },
    include: { event: true, items: true },
  });
  if (!order) notFound();
  if (order.status === "PAID" || order.status === "REFUND_REQUIRED") redirect(`/orders/${order.token}`);

  if (order.status !== "PENDING") {
    return (
      <div className="grid min-h-screen place-items-center px-6 text-center">
        <div className="max-w-sm">
          <h1 className="text-[20px] font-extrabold">Commande expirée</h1>
          <p className="mt-2 text-mute">
            Le temps de réservation est écoulé et les tickets ont été remis en vente. Vous pouvez refaire votre sélection.
          </p>
          <Link href={`/events/${order.event.slug}`} className="mt-6 inline-block rounded-full bg-brand px-7 py-3.5 font-bold text-white">
            Retour à l'événement
          </Link>
        </div>
      </div>
    );
  }

  const providers = await enabledProviders();
  const customer = await getCustomer();

  return (
    <CheckoutView
      menu={<SiteMenu name={customer?.name ?? null} />}
      buyer={customer ? { name: customer.name, email: customer.email } : undefined}
      providers={providers}
      token={order.token}
      backHref={`/events/${order.event.slug}`}
      secondsLeft={Math.max(0, Math.floor((order.expiresAt.getTime() - Date.now()) / 1000))}
      event={{
        title: order.event.title,
        dateLabel: formatShortDate(order.event.startsAt),
        city: order.event.city,
        poster: order.event.posterUrl,
      }}
      items={order.items.map((i) => ({ name: i.name, qty: i.quantity, unit: i.unitPrice }))}
      subtotal={order.subtotal}
      discount={order.discount}
      total={order.total}
    />
  );
}
