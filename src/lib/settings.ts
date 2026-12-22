import { cache } from "react";
import { db } from "./db";

/** Réglages modifiables depuis l'admin, stockés en base (clé / valeur). */
export const SETTING_DEFAULTS = {
  geniuspay_enabled: "true",
  fapshi_enabled: "false",
  fapshi_mode: "sandbox", // "sandbox" | "live"
  site_description: "Achetez vos tickets d'événements au Cameroun en ligne et payez par Mobile Money ou carte bancaire.",
  site_keywords: "billetterie, tickets, événements, concert, Cameroun, Yaoundé, Douala, Mobile Money",
  site_og_image: "",
  google_verification: "",
  commission_default: "10", // % prélevé par TikAfrik sur les ventes des organisateurs
  organizers_open: "true", // inscriptions ouvertes
  organizers_auto_approve: "false", // true = compte actif tout de suite, sinon validation par l'admin
  organizers_review_events: "true", // true = chaque événement est validé par l'admin avant publication
  stats_reset_at: "", // date de remise à zéro des statistiques du tableau de bord (vide = tout compter)
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;
export type Settings = Record<SettingKey, string>;

export const getSettings = cache(async (): Promise<Settings> => {
  const out: Settings = { ...SETTING_DEFAULTS };
  try {
    const rows = await db.setting.findMany();
    for (const r of rows) if (r.key in out) out[r.key as SettingKey] = r.value;
  } catch (e) {
    // base injoignable ou table pas encore créée : on retombe sur les valeurs par défaut
    console.error("[settings] lecture impossible", e);
  }
  return out;
});

export async function saveSettings(entries: Partial<Record<SettingKey, string>>) {
  await db.$transaction(
    Object.entries(entries).map(([key, value]) =>
      db.setting.upsert({ where: { key }, update: { value: value ?? "" }, create: { key, value: value ?? "" } }),
    ),
  );
}

/* ───────────── Fapshi ───────────── */

/** Les clés Fapshi restent dans les variables d'environnement (jamais en base). */
export const fapshiConfigured = () => !!(process.env.FAPSHI_API_USER && process.env.FAPSHI_API_KEY);

export type Providers = { geniuspay: boolean; fapshi: boolean };

/** Moyens de paiement réellement utilisables : activés dans l'admin ET configurés. */
export async function enabledProviders(): Promise<Providers> {
  const s = await getSettings();
  return {
    geniuspay: s.geniuspay_enabled === "true",
    fapshi: s.fapshi_enabled === "true" && fapshiConfigured(),
  };
}
