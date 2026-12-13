import { db } from "./db";

// Les moteurs d'image (OG, billet e-mail) lisent PNG, JPEG et GIF ; pas WebP.
const OK = /^image\/(png|jpe?g|gif)$/i;
const MAX = 4_000_000;

/** Affiche → data URL, depuis la base (/api/media/…) ou une URL https. `null` si absente ou illisible. */
export async function posterDataUrl(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    if (url.startsWith("/api/media/")) {
      const m = await db.media.findUnique({ where: { id: url.split("/").pop() ?? "" } });
      if (!m || !OK.test(m.mime) || m.data.length > MAX) return null;
      return `data:${m.mime};base64,${Buffer.from(m.data).toString("base64")}`;
    }
    if (/^https:\/\//i.test(url)) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4000);
      const res = await fetch(url, { signal: ctrl.signal }).finally(() => clearTimeout(timer));
      const mime = (res.headers.get("content-type") || "").split(";")[0];
      if (!res.ok || !OK.test(mime)) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > MAX) return null;
      return `data:${mime};base64,${buf.toString("base64")}`;
    }
  } catch {
    /* affiche illisible : on continue sans elle */
  }
  return null;
}
