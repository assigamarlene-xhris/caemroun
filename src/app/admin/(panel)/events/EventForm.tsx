import type { Badge, Event } from "@prisma/client";
import { CATEGORIES } from "@/lib/categories";
import { BadgePicker } from "@/components/admin/BadgePicker";
import { SeoFields } from "@/components/admin/SeoFields";
import { Section } from "@/components/admin/ui";
import { SITE_NAME, SITE_URL } from "@/lib/env";
import { toLocalInput } from "@/lib/format";
import { saveEventAction } from "@/app/admin/actions";

type EventWithBadges = Event & { badges: Pick<Badge, "id">[] };

type Props = {
  event?: EventWithBadges & { submittedAt?: Date | null; reviewNote?: string | null };
  badges?: Badge[];
  /** Action d'enregistrement (admin par défaut) */
  action?: (formData: FormData) => void | Promise<void>;
  /** Présent dans l'espace organisateur : nom imposé, pas de badges, publication soumise à validation */
  organizer?: { orgName: string; reviewRequired: boolean };
};

export function EventForm({ event, badges = [], action = saveEventAction, organizer }: Props) {
  const awaitingReview = !!organizer?.reviewRequired && !event?.published;
  return (
    <form action={action} encType="multipart/form-data" className="space-y-8">
      {event && <input type="hidden" name="id" value={event.id} />}

      <Section title="Informations" description="Ce que vos clients voient en haut de la page de l'événement.">
        <div className="card space-y-4">
          <div>
            <label className="label" htmlFor="title">Titre de l'événement</label>
            <input id="title" name="title" required defaultValue={event?.title} className="input" placeholder="Ex : Concert Homecoming" />
          </div>
          <div>
            <label className="label" htmlFor="category">Catégorie</label>
            <select id="category" name="category" defaultValue={event?.category ?? "AUTRE"} className="input">
              {CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>{c.label}</option>
              ))}
            </select>
            <p className="hint">Sert aux filtres de la page d'accueil.</p>
          </div>
          <div>
            <label className="label" htmlFor="artists">Artiste(s) à l'affiche (optionnel)</label>
            <input id="artists" name="artists" defaultValue={event?.artists ?? ""} className="input" placeholder="Ex : Fally Ipupa · Tiakola · Tayc" />
            <p className="hint">Affiché sur le billet envoyé par e-mail. Séparez les noms par « · ».</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="startsAt">Date et heure (heure du Cameroun)</label>
              <input id="startsAt" name="startsAt" type="datetime-local" required defaultValue={toLocalInput(event?.startsAt)} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="slug">Lien de la page (optionnel)</label>
              <input id="slug" name="slug" defaultValue={event?.slug} className="input" placeholder="généré à partir du titre" />
            </div>
            <div>
              <label className="label" htmlFor="venue">Lieu</label>
              <input id="venue" name="venue" required defaultValue={event?.venue} className="input" placeholder="Palais Polyvalent des Sports" />
            </div>
            <div>
              <label className="label" htmlFor="city">Ville</label>
              <input id="city" name="city" required defaultValue={event?.city} className="input" placeholder="Yaoundé, Cameroun" />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="mapUrl">Lien Google Maps (optionnel)</label>
              <input id="mapUrl" name="mapUrl" type="url" defaultValue={event?.mapUrl ?? ""} className="input" placeholder="https://maps.app.goo.gl/…" />
              <p className="hint">
                Dans Google Maps : ouvrez le lieu → « Partager » → « Copier le lien ». Sans lien, le site cherche automatiquement « lieu + ville » sur Google Maps.
              </p>
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="organizerName">Organisateur</label>
              <input
                id="organizerName"
                name="organizerName"
                required
                defaultValue={organizer ? organizer.orgName : event?.organizerName}
                readOnly={!!organizer}
                className={`input ${organizer ? "bg-slate-50 text-slate-500" : ""}`}
              />
              {organizer && <p className="hint">Le nom de votre organisation, modifiable dans « Mon profil ».</p>}
            </div>
          </div>
        </div>
      </Section>

      {!organizer && (
      <Section title="Badges" description="Mettez l'événement en avant : « Promo spéciale », « Soirée de gala »… Les badges se créent dans la page Badges.">
        <div className="card">
          <BadgePicker badges={badges} selected={event?.badges.map((b) => b.id)} />
        </div>
      </Section>
      )}

      <Section title="Affiche" description="Image affichée sur l'accueil et en haut de la page. Format paysage recommandé.">
        <div className="card grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="poster">Envoyer une image (3 Mo max)</label>
            <input id="poster" name="poster" type="file" accept="image/*" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="posterUrl">… ou coller un lien</label>
            <input id="posterUrl" name="posterUrl" defaultValue={event?.posterUrl ?? ""} className="input" placeholder="https://…" />
          </div>
        </div>
      </Section>

      <Section title="Contenu" description="Les onglets « Détails » et « Conditions » de la page publique.">
        <div className="card space-y-4">
          <div>
            <label className="label" htmlFor="description">Détails</label>
            <textarea id="description" name="description" rows={5} defaultValue={event?.description} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="conditions">Conditions</label>
            <textarea id="conditions" name="conditions" rows={5} defaultValue={event?.conditions} className="input" placeholder="Âge minimum, remboursement, objets interdits…" />
          </div>
        </div>
      </Section>

      <Section title="Référencement (SEO)" description="Comment l'événement apparaît dans Google et quand on partage son lien.">
        <div className="card">
          <SeoFields
            defaultTitle={event?.seoTitle ?? ""}
            defaultDescription={event?.seoDescription ?? ""}
            siteUrl={SITE_URL}
            siteName={SITE_NAME}
          />
        </div>
      </Section>

      <Section
        title="Publication"
        description={
          organizer?.reviewRequired
            ? "Votre événement est relu par l'équipe TikAfrik avant d'apparaître sur le site."
            : undefined
        }
      >
        <div className="card space-y-3">
          {event?.reviewNote && !event.published && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-800">
              <strong>Refusé :</strong> {event.reviewNote}
            </p>
          )}
          {event?.submittedAt && !event.published && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">En attente de validation par l'équipe TikAfrik.</p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="flex items-center gap-2.5 text-[13px] font-medium">
              <input type="checkbox" name="published" defaultChecked={event?.published || !!event?.submittedAt} className="h-4 w-4 accent-[#DC3330]" />
              {awaitingReview ? "Soumettre à la validation pour publication" : "Publié : visible sur le site et dans Google"}
            </label>
            <button className="btn btn-primary">{event ? "Enregistrer l'événement" : "Créer l'événement"}</button>
          </div>
        </div>
      </Section>
    </form>
  );
}
