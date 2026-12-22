import { EmptyState, PageHeader } from "@/components/admin/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Flash } from "@/components/Flash";
import { BADGE_COLORS, badgeColor, type BadgeColor } from "@/lib/badges";
import { db } from "@/lib/db";
import { deleteBadgeAction, saveBadgeAction } from "@/app/admin/actions";

export const metadata = { title: "Badges" };

function ColorPicker({ name, value, uid }: { name: string; value: string; uid: string }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Couleur du badge">
      {(Object.keys(BADGE_COLORS) as BadgeColor[]).map((k) => (
        <label key={k} className="cursor-pointer" title={BADGE_COLORS[k].label}>
          <input type="radio" name={name} value={k} defaultChecked={value === k} id={`${uid}-${k}`} className="peer sr-only" />
          <span
            className={`block h-6 w-6 rounded-full ${BADGE_COLORS[k].dot} ring-offset-2 transition peer-checked:ring-2 peer-checked:ring-slate-900 peer-focus-visible:ring-2 peer-focus-visible:ring-brand`}
          />
          <span className="sr-only">{BADGE_COLORS[k].label}</span>
        </label>
      ))}
    </div>
  );
}

export default async function BadgesPage({ searchParams }: { searchParams: { ok?: string; err?: string } }) {
  const badges = await db.badge.findMany({
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    include: { _count: { select: { events: true, ticketTypes: true } } },
  });

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Badges"
        description="Créez des badges (« Promo spéciale », « Soirée de gala », « Édition 2026 »…) puis attribuez-les à un événement ou à un type de ticket depuis leur page. Ils s'affichent sur le site public."
      />
      <Flash ok={searchParams.ok} err={searchParams.err} />

      <form action={saveBadgeAction} className="card mb-6 grid gap-4 sm:grid-cols-[1fr_auto_auto] sm:items-end">
        <div>
          <label className="label" htmlFor="new-label">Nouveau badge</label>
          <input id="new-label" name="label" required maxLength={30} placeholder="Promo spéciale" className="input" />
        </div>
        <div>
          <span className="label">Couleur</span>
          <ColorPicker name="color" value="red" uid="new" />
        </div>
        <button className="btn btn-primary">Créer le badge</button>
        <input type="hidden" name="position" value={badges.length + 1} />
      </form>

      <div className="card overflow-x-auto p-0">
        {badges.length === 0 ? (
          <EmptyState title="Aucun badge">Créez votre premier badge ci-dessus.</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {badges.map((b) => (
              <li key={b.id} className={`p-4 ${b.active ? "" : "bg-slate-50"}`}>
                <form action={saveBadgeAction} className="grid gap-3 lg:grid-cols-[auto_1fr_auto_80px_auto_auto] lg:items-center">
                  <input type="hidden" name="id" value={b.id} />
                  <span className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-[12px] font-bold ${badgeColor(b.color).chip} ${b.active ? "" : "opacity-50"}`}>
                    {b.label}
                  </span>
                  <div>
                    <input name="label" required maxLength={30} defaultValue={b.label} aria-label="Texte du badge" className="input" />
                    <p className="hint">
                      {b._count.events} événement{b._count.events > 1 ? "s" : ""} · {b._count.ticketTypes} ticket{b._count.ticketTypes > 1 ? "s" : ""}
                    </p>
                  </div>
                  <ColorPicker name="color" value={b.color} uid={b.id} />
                  <input name="position" type="number" min={0} defaultValue={b.position} aria-label="Ordre d'affichage" title="Ordre d'affichage" className="input" />
                  <label className="flex items-center gap-2 text-[13px] font-medium">
                    <input type="checkbox" name="active" defaultChecked={b.active} className="h-4 w-4 accent-[#C30B44]" />
                    Visible
                  </label>
                  <button className="btn btn-ghost">Enregistrer</button>
                </form>
                <form action={deleteBadgeAction} className="mt-2">
                  <input type="hidden" name="id" value={b.id} />
                  <ConfirmButton message={`Supprimer le badge « ${b.label} » ? Il sera retiré de tous les événements et tickets.`} className="text-[12px] font-medium text-red-700 hover:underline">
                    Supprimer
                  </ConfirmButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
