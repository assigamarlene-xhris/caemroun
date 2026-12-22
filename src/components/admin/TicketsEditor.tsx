import type { Badge, TicketType } from "@prisma/client";
import { BadgePicker } from "@/components/admin/BadgePicker";
import { ConfirmButton } from "@/components/ConfirmButton";
import { fcfa, toLocalInput } from "@/lib/format";
import { availability, remaining } from "@/lib/orders";
import { TAGS } from "@/lib/tags";
import { PASS_COLORS } from "@/lib/ticket-colors";

const STATE_LABEL = {
  sold_out: "Sold out",
  almost: "Bientôt épuisé",
  limited: "Places limitées",
  available: "Disponible",
  not_started: "Vente pas commencée",
  ended: "Vente terminée",
} as const;

type Action = (formData: FormData) => void | Promise<void>;
export type TicketWithBadges = TicketType & { badges?: Pick<Badge, "id">[] };

/** Liste des types de tickets d'un événement + formulaire d'ajout. `badges` absent = pas de sélecteur de badges (organisateurs). */
export function TicketsEditor({
  eventId,
  tickets,
  badges,
  saveAction,
  deleteAction,
}: {
  eventId: string;
  tickets: TicketWithBadges[];
  badges?: Badge[];
  saveAction: Action;
  deleteAction: Action;
}) {
  return (
    <div className="space-y-4">
      {tickets.map((t) => (
        <TicketForm key={t.id} eventId={eventId} t={t} badges={badges} saveAction={saveAction} deleteAction={deleteAction} />
      ))}
      <div className="rounded-xl border-2 border-dashed border-slate-300 bg-white p-5">
        <h3 className="mb-3 text-[14px] font-semibold">Ajouter un type de ticket</h3>
        <TicketFields eventId={eventId} badges={badges} saveAction={saveAction} />
      </div>
    </div>
  );
}

function TicketForm({ eventId, t, badges, saveAction, deleteAction }: { eventId: string; t: TicketWithBadges; badges?: Badge[]; saveAction: Action; deleteAction: Action }) {
  const state = availability(t);
  return (
    <div className="card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[15px] font-semibold">{t.name} · {fcfa(t.price)}</h3>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="rounded-full bg-gray-100 px-2.5 py-1">{t.sold} vendus</span>
          <span className="rounded-full bg-gray-100 px-2.5 py-1">{t.reserved} réservés</span>
          <span className="rounded-full bg-gray-100 px-2.5 py-1">{remaining(t)} restants</span>
          <span className="rounded-full bg-brand-soft px-2.5 py-1 text-brand">{STATE_LABEL[state]}</span>
          {!t.active && <span className="rounded-full bg-gray-800 px-2.5 py-1 text-white">Masqué</span>}
        </div>
      </div>
      <TicketFields eventId={eventId} t={t} badges={badges} saveAction={saveAction} />
      <form action={deleteAction} className="mt-3 border-t border-gray-100 pt-3">
        <input type="hidden" name="id" value={t.id} />
        <input type="hidden" name="eventId" value={eventId} />
        <ConfirmButton message={`Supprimer le ticket « ${t.name} » ?`} className="text-xs font-bold text-red-700 hover:underline">
          Supprimer ce type de ticket
        </ConfirmButton>
      </form>
    </div>
  );
}

function TicketFields({ eventId, t, badges, saveAction }: { eventId: string; t?: TicketWithBadges; badges?: Badge[]; saveAction: Action }) {
  return (
    <form action={saveAction} className="space-y-3">
      {t && <input type="hidden" name="id" value={t.id} />}
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <label className="label">Nom (ex : VIP)</label>
          <input name="name" required defaultValue={t?.name} className="input" />
        </div>
        <div>
          <label className="label">Prix (F CFA)</label>
          <input name="price" type="number" min={0} step={1} required defaultValue={t?.price} className="input" />
        </div>
        <div>
          <label className="label">Nombre de pass</label>
          <input name="quantity" type="number" min={0} step={1} required defaultValue={t?.quantity} className="input" />
        </div>
        <div>
          <label className="label">Max par commande</label>
          <input name="maxPerOrder" type="number" min={1} max={100} defaultValue={t?.maxPerOrder ?? 10} className="input" />
        </div>
        <div>
          <label className="label">Ordre d'affichage</label>
          <input name="position" type="number" min={0} defaultValue={t?.position ?? 0} className="input" />
        </div>
        <div>
          <label className="label">Début des ventes</label>
          <input name="salesStart" type="datetime-local" defaultValue={toLocalInput(t?.salesStart)} className="input" />
        </div>
        <div>
          <label className="label">Fin des ventes</label>
          <input name="salesEnd" type="datetime-local" defaultValue={toLocalInput(t?.salesEnd)} className="input" />
        </div>
      </div>
      <div>
        <label className="label">Détails du ticket (affichés dans « Détails du ticket »)</label>
        <textarea name="details" rows={2} defaultValue={t?.details} className="input" placeholder="Ce que comprend ce ticket : placement, boisson offerte…" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor={`color-${t?.id ?? "new"}`}>Couleur du pass (billet envoyé par e-mail)</label>
          <select id={`color-${t?.id ?? "new"}`} name="color" defaultValue={t?.color ?? ""} className="input">
            <option value="">Automatique (selon le nom)</option>
            {Object.entries(PASS_COLORS).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor={`tag-${t?.id ?? "new"}`}>Étiquette du pass</label>
          <select id={`tag-${t?.id ?? "new"}`} name="tag" defaultValue={t?.tag ?? ""} className="input">
            <option value="">Aucune</option>
            {Object.entries(TAGS).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2 self-end pb-2 text-[13px] font-medium">
          <input type="checkbox" name="autoTags" defaultChecked={t ? t.autoTags : true} className="h-4 w-4 accent-[#C30B44]" />
          Étiquettes automatiques (« Plus demandé »)
        </label>
      </div>
      {badges && (
        <div>
          <label className="label">Badges du ticket (ex : « Promo spéciale »)</label>
          <BadgePicker badges={badges} selected={t?.badges?.map((b) => b.id)} />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-5 text-[13px] font-medium">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="active" defaultChecked={t ? t.active : true} className="h-4 w-4 accent-[#C30B44]" /> Visible sur le site
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="soldOutOverride" defaultChecked={t?.soldOutOverride} className="h-4 w-4 accent-[#C30B44]" /> Forcer « Sold out »
          </label>
        </div>
        <button className="btn btn-primary">{t ? "Enregistrer" : "Ajouter le ticket"}</button>
      </div>
    </form>
  );
}
