import Link from "next/link";
import { IconPlus } from "@/components/admin/icons";
import { EmptyState, PageHeader, Pill } from "@/components/admin/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Flash } from "@/components/Flash";
import { badgeColor } from "@/lib/badges";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { deleteEventAction, duplicateEventAction } from "@/app/admin/actions";

export const metadata = { title: "Événements" };

export default async function EventsPage({ searchParams }: { searchParams: { ok?: string; err?: string } }) {
  const events = await db.event.findMany({ orderBy: { startsAt: "desc" }, include: { ticketTypes: true, badges: true, organizer: { select: { orgName: true } }, _count: { select: { orders: true } } } });
  return (
    <div>
      <PageHeader
        title="Événements"
        description="Créez vos événements, réglez les tickets et les badges, puis publiez-les."
        actions={
          <Link href="/admin/events/new" className="btn btn-primary">
            <IconPlus className="h-4 w-4" /> Nouvel événement
          </Link>
        }
      />
      <Flash ok={searchParams.ok} err={searchParams.err} />
      <div className="card overflow-x-auto p-0">
        <table className="table-admin">
          <thead>
            <tr>
              <th>Événement</th>
              <th>Date</th>
              <th>Vendus</th>
              <th>Statut</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {events.length === 0 && (
              <tr>
                <td colSpan={5}>
                  <EmptyState title="Aucun événement pour le moment">Cliquez sur « Nouvel événement » pour commencer.</EmptyState>
                </td>
              </tr>
            )}
            {events.map((e) => {
              const total = e.ticketTypes.reduce((a, t) => a + t.quantity, 0);
              const sold = e.ticketTypes.reduce((a, t) => a + t.sold, 0);
              return (
                <tr key={e.id}>
                  <td>
                    <Link href={`/admin/events/${e.id}`} className="font-semibold hover:text-brand">
                      {e.title}
                    </Link>
                    <p className="text-[12px] text-slate-500">
                      {e.venue}, {e.city}
                      {e.organizer && <> · {e.organizer.orgName}</>}
                    </p>
                    {e.badges.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {e.badges.map((b) => (
                          <span key={b.id} className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${badgeColor(b.color).soft}`}>
                            {b.label}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap">{formatDateTime(e.startsAt)}</td>
                  <td className="whitespace-nowrap">
                    {sold} / {total}
                  </td>
                  <td>
                    {e.submittedAt && !e.published ? <Pill tone="amber">À valider</Pill> : <Pill tone={e.published ? "green" : "gray"}>{e.published ? "Publié" : "Brouillon"}</Pill>}
                  </td>
                  <td className="whitespace-nowrap text-right text-[13px]">
                    <Link href={`/events/${e.slug}`} target="_blank" className="mr-3 font-medium text-slate-500 hover:text-brand">
                      Voir
                    </Link>
                    <form action={duplicateEventAction} className="mr-3 inline">
                      <input type="hidden" name="id" value={e.id} />
                      <ConfirmButton type="submit" message="Dupliquer cet événement et tous ses types de tickets ?" className="font-medium text-slate-500 hover:text-brand">
                        Dupliquer
                      </ConfirmButton>
                    </form>
                    <Link href={`/admin/events/${e.id}`} className="font-semibold text-brand">
                      Modifier
                    </Link>
                    <form action={deleteEventAction} className="ml-3 inline">
                      <input type="hidden" name="id" value={e.id} />
                      <input type="hidden" name="confirm" value="SUPPRIMER" />
                      <ConfirmButton
                        type="submit"
                        className="font-semibold text-red-600 hover:underline"
                        message={`Supprimer définitivement « ${e.title} » ?\n\nCommandes supprimées avec lui : ${e._count.orders}. Les tickets émis ne seront plus valables, les paiements enregistrés seront effacés et aucun remboursement n'est effectué. Action irréversible.`}
                      >
                        Supprimer
                      </ConfirmButton>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
