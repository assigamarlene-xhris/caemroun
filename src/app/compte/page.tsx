import Link from "next/link";
import { redirect } from "next/navigation";
import { getCustomer } from "@/lib/customer-auth";
import { db } from "@/lib/db";
import { fcfa, formatEventDate } from "@/lib/format";
import { AuthShell, submit } from "./AuthShell";
import { logoutCustomerAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mes billets", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: { ok?: string } }) {
  const customer = await getCustomer();
  if (!customer?.verifiedAt) redirect("/compte/connexion");
  // toutes les commandes payées avec cette adresse, y compris celles passées sans compte
  const orders = await db.order.findMany({
    where: { status: "PAID", customerEmail: { equals: customer.email, mode: "insensitive" } },
    orderBy: { createdAt: "desc" },
    include: { event: true, _count: { select: { tickets: true } } },
  });
  return (
    <AuthShell title="Mes billets" intro={customer.email} ok={searchParams.ok}>
      {orders.length === 0 ? (
        <p className="rounded-2xl border border-gray-200 bg-white p-6 text-center text-mute">
          Aucun billet pour cette adresse. <Link href="/#evenements" className="font-bold text-brand">Voir les événements</Link>
        </p>
      ) : (
        <ul className="space-y-3">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/orders/${o.token}`} className="block rounded-2xl border border-gray-200 bg-white p-4">
                <span className="block font-extrabold">{o.event.title}</span>
                <span className="block text-[13px] text-mute">{formatEventDate(o.event.startsAt)}</span>
                <span className="mt-1 block text-[13px] font-bold text-brand">{o._count.tickets} ticket{o._count.tickets > 1 ? "s" : ""}, {fcfa(o.total)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <form action={logoutCustomerAction} className="mt-6">
        <button className={submit}>Se déconnecter</button>
      </form>
    </AuthShell>
  );
}
