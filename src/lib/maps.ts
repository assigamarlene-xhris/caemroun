/**
 * Lien Google Maps d'un événement.
 * - Si l'admin colle un lien précis (partage Google Maps), on l'utilise.
 * - Sinon on construit une recherche « lieu + ville » : Google Maps trouve l'endroit et propose l'itinéraire.
 */
const GOOGLE_HOST = /^(www\.|maps\.)?google\.[a-z.]{2,6}$/i;

/** N'accepte que de vrais liens Google Maps (https), pour qu'un lien saisi ne puisse pas rediriger ailleurs. */
export function isValidMapUrl(raw: string) {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return false;
    if (u.hostname === "maps.app.goo.gl") return true;
    if (u.hostname === "goo.gl" && u.pathname.startsWith("/maps")) return true;
    return GOOGLE_HOST.test(u.hostname) && (u.pathname.startsWith("/maps") || u.hostname.startsWith("maps."));
  } catch {
    return false;
  }
}

export function mapsLink(venue: string, city: string, mapUrl?: string | null) {
  if (mapUrl && isValidMapUrl(mapUrl)) return mapUrl;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venue}, ${city}`)}`;
}
