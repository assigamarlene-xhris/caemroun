/**
 * Couleur d'un pass, comme sur les billets imprimés : une couleur par catégorie
 * (Standard vert, Prestige terracotta, VIP marron, VVIP or…).
 * L'admin peut forcer une couleur sur chaque type de ticket ; sinon elle se déduit du nom.
 * Module sans dépendance serveur : utilisable côté site, e-mail et image du billet.
 */
export const PASS_COLORS = {
  green: { label: "Vert sauge", bg: "#4F6B4A", fg: "#FFFFFF", accent: "#E8CF8A" },
  terracotta: { label: "Terracotta", bg: "#B5524A", fg: "#FFFFFF", accent: "#F2D79A" },
  brown: { label: "Marron", bg: "#3B2314", fg: "#FFFFFF", accent: "#E3BF63" },
  gold: { label: "Or", bg: "#E3BF63", fg: "#2A1A05", accent: "#3B2314" },
  bordeaux: { label: "Bordeaux", bg: "#5C0B19", fg: "#FFFFFF", accent: "#F5C451" },
  blue: { label: "Bleu nuit", bg: "#243B6B", fg: "#FFFFFF", accent: "#F2D79A" },
  purple: { label: "Violet", bg: "#4B2A6B", fg: "#FFFFFF", accent: "#F5C451" },
} as const;

export type PassColorKey = keyof typeof PASS_COLORS;
export const isPassColor = (v: string | null | undefined): v is PassColorKey => !!v && v in PASS_COLORS;

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/** Choix automatique d'après le nom de la catégorie ; une catégorie inconnue reçoit toujours la même couleur. */
export function autoPassColor(name: string): PassColorKey {
  const n = norm(name);
  if (/(vvip|platinum|platine|royal|gold)/.test(n) || n === "or") return "gold";
  if (/vip/.test(n)) return "brown";
  if (/(prestige|premium|privilege|silver|argent)/.test(n)) return "terracotta";
  if (/(standard|classique|classic|normal|simple|general|economique|early)/.test(n)) return "green";
  const rest: PassColorKey[] = ["bordeaux", "blue", "purple", "green", "terracotta"];
  let h = 0;
  for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return rest[h % rest.length];
}

export function passPalette(name: string, override?: string | null) {
  const key = isPassColor(override) ? override : autoPassColor(name);
  return { key, ...PASS_COLORS[key] };
}
