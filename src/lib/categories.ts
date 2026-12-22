/** Catégories d'événements affichées en filtres sur la page d'accueil. */
export const CATEGORIES = [
  { key: "CONCERT", label: "Concerts", tag: "Concert", icon: "M9 18V5l11-2v13 M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" },
  { key: "SPECTACLE", label: "Spectacles", tag: "Spectacle", icon: "M4 4h16v7a8 8 0 0 1-16 0z M9 9h.01 M15 9h.01 M9 13q3 2.5 6 0" },
  { key: "SPORT", label: "Sports", tag: "Sport", icon: "M8 4h8v5a4 4 0 0 1-8 0z M8 6H4c0 3 2 4 4 4 M16 6h4c0 3-2 4-4 4 M12 13v4 M8 20h8 M10 17h4v3h-4z" },
  { key: "FESTIVAL", label: "Festivals", tag: "Festival", icon: "M4 6h16v14H4z M4 10h16 M8 3v5 M16 3v5" },
  { key: "AUTRE", label: "Autres", tag: "Événement", icon: "M3 8l13-5 5 13-13 5z M9 9l6 6" },
] as const;

export const isCategory = (v: string) => CATEGORIES.some((c) => c.key === v);
export const categoryOf = (key: string) => CATEGORIES.find((c) => c.key === key) ?? CATEGORIES[CATEGORIES.length - 1];
