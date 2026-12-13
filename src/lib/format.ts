const NBSP = "\u00A0";
const TZ = "Africa/Douala"; // UTC+1, pas d'heure d'été

export function fcfa(n: number) {
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, NBSP) + NBSP + "F" + NBSP + "CFA";
}

export function pad2(n: number) {
  return String(n).padStart(2, "0");
}

/** « sam. 19 déc. 2026 | 00h00 » */
export function formatEventDate(d: Date) {
  const day = new Intl.DateTimeFormat("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: TZ,
  }).format(d);
  return `${day} | ${formatTime(d)}`;
}

/** « Samedi 19 décembre 2026 » */
export function formatLongDate(d: Date) {
  const t = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ }).format(d);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** « 19 déc. 2026 à 00h00 » */
export function formatShortDate(d: Date) {
  const day = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: TZ }).format(d);
  return `${day} à ${formatTime(d)}`;
}

/** « 19 déc. 2026 à 00h00 » avec le jour de la semaine, pour l'admin */
export function formatDateTime(d: Date) {
  const day = new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: TZ,
  }).format(d);
  return `${day} ${formatTime(d)}`;
}

export function formatTime(d: Date) {
  const parts = new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: TZ,
  }).formatToParts(d);
  const h = parts.find((p) => p.type === "hour")?.value ?? "00";
  const m = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${h}h${m}`;
}

/** Date → valeur d'un <input type="datetime-local"> (heure du Cameroun) */
export function toLocalInput(d: Date | null | undefined) {
  if (!d) return "";
  return new Date(d.getTime() + 3600_000).toISOString().slice(0, 16);
}

/** Valeur d'un <input type="datetime-local"> (heure du Cameroun) → Date */
export function fromLocalInput(v: string | null | undefined) {
  if (!v) return null;
  const d = new Date(`${v}:00+01:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
