import { getSettings } from "./settings";

/**
 * Client Fapshi (https://docs.fapshi.com), via le service de paiement (dossier payment/).
 * Le site n'appelle pas Fapshi directement : les clés restent sur le service de paiement.
 * - POST /initiate-pay        → crée un lien de paiement (page hébergée Fapshi : MTN MoMo / Orange Money)
 * - GET  /payment-status/{id} → statut d'une transaction : CREATED | PENDING | SUCCESSFUL | FAILED | EXPIRED
 * Montant minimum : 100 F CFA.
 */

export class FapshiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status = 500, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export type FapshiPayment = {
  transId: string;
  status: string;
  amount?: number;
  externalId?: string | null;
  medium?: string | null;
  link?: string | null;
};

async function call<T>(path: string, init?: RequestInit, timeoutMs = 25_000): Promise<T> {
  const base = (process.env.PAYMENT_SERVICE_URL || "").replace(/\/$/, "");
  const secret = process.env.PAYMENT_SERVICE_SECRET;
  if (!base || !secret) {
    throw new FapshiError("Le service de paiement n'est pas configuré", 500, "NOT_CONFIGURED");
  }
  const settings = await getSettings();

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${base}/fapshi${path}`, {
      ...init,
      headers: {
        "x-service-secret": secret,
        "x-fapshi-mode": settings.fapshi_mode,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      signal: ctrl.signal,
      cache: "no-store",
    });
    const text = await res.text();
    let json: { success?: boolean; data?: T; error?: { code?: string; message?: string } } | null = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* réponse non JSON */
    }
    if (!res.ok || !json || json.success === false || json.data === undefined) {
      throw new FapshiError(json?.error?.message || `Erreur du service de paiement (${res.status})`, res.status, json?.error?.code);
    }
    return json.data;
  } catch (e) {
    if (e instanceof FapshiError) throw e;
    throw new FapshiError("Le service de paiement est injoignable, réessayez dans un instant", 502, "NETWORK");
  } finally {
    clearTimeout(timer);
  }
}

/** Les clés Fapshi sont sur le service de paiement : on lui demande si elles sont présentes. */
export async function fapshiConfigured() {
  try {
    return (await call<{ configured: boolean }>("/config", undefined, 8_000)).configured === true;
  } catch (e) {
    console.error("[fapshi] service de paiement indisponible", e);
    return false;
  }
}

export type FapshiInitBody = {
  amount: number;
  email: string;
  redirectUrl: string;
  externalId: string;
  message?: string;
};

export async function fapshiInitiate(body: FapshiInitBody) {
  const out = await call<{ link?: string; transId?: string }>("/initiate-pay", {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!out.link || !out.transId) throw new FapshiError("Réponse Fapshi incomplète", 502);
  return { link: out.link, transId: out.transId };
}

export const fapshiGetStatus = (transId: string) =>
  call<FapshiPayment>(`/payment-status/${encodeURIComponent(transId)}`);
