import { readFile } from "fs/promises";
import path from "path";
import { ImageResponse } from "next/og";

/**
 * Partie gauche du billet, dessinée en image comme un billet imprimé : bande latérale avec la catégorie en vertical,
 * affiche, titre, artistes, et cartouche de prix à la couleur de la catégorie avec la date.
 * Une image garantit le même rendu dans Gmail, Outlook et Apple Mail ; les informations sont répétées en texte dans l'e-mail.
 */
export const ART_SIZE = { width: 820, height: 700 } as const;
const STRIPE = 70; // largeur de la bande latérale
const VERT_LEN = 500; // longueur disponible pour le texte vertical

export type TicketArtData = {
  title: string;
  artists: string | null;
  category: string; // « Standard »
  price: string; // « 5 000 F CFA »
  dateLine: string; // « LUNDI 10 MAI 2027 · 18H00 »
  place: string; // « Palais Polyvalent des Sports, Yaoundé »
  poster: string | null; // data URL (png/jpeg/gif) ou null
  palette: { bg: string; fg: string; accent: string };
};

async function loadFonts() {
  try {
    const dir = path.join(process.cwd(), "src", "assets", "fonts");
    const [regular, bold] = await Promise.all([readFile(path.join(dir, "Inter-Regular.woff")), readFile(path.join(dir, "Inter-Bold.woff"))]);
    return [
      { name: "Inter", data: regular, weight: 400 as const, style: "normal" as const },
      { name: "Inter", data: bold, weight: 700 as const, style: "normal" as const },
    ];
  } catch {
    return undefined; // police par défaut du moteur d'image
  }
}

export async function renderTicketArt(d: TicketArtData): Promise<Buffer> {
  const { width, height } = ART_SIZE;
  const { bg, fg, accent } = d.palette;
  const titleSize = d.title.length <= 18 ? 64 : d.title.length <= 30 ? 54 : d.title.length <= 46 ? 46 : 40;
  const plateLeft = STRIPE + 26;
  const plateWidth = width - plateLeft - 26;
  const fonts = await loadFonts();

  const res = new ImageResponse(
    (
      <div style={{ width, height, display: "flex", position: "relative", overflow: "hidden", background: "linear-gradient(135deg, #5c0b19 0%, #3b0711 55%, #1c0308 100%)", fontFamily: "Inter" }}>
        {d.poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={d.poster} alt="" width={width} height={height} style={{ position: "absolute", top: 0, left: 0, width, height, objectFit: "cover" }} />
        ) : (
          <>
            <div style={{ position: "absolute", top: -60, left: width - 240, width: 280, height: 280, borderRadius: 140, background: bg, opacity: 0.55, display: "flex" }} />
            <div style={{ position: "absolute", top: 250, left: width - 360, width: 190, height: 190, borderRadius: 95, background: accent, opacity: 0.3, display: "flex" }} />
          </>
        )}
        {/* lisibilité du texte sur l'affiche */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width,
            height,
            display: "flex",
            background: d.poster
              ? "linear-gradient(90deg, rgba(20,6,6,0.9) 0%, rgba(20,6,6,0.7) 50%, rgba(20,6,6,0.05) 100%)"
              : "linear-gradient(90deg, rgba(20,6,6,0.35) 0%, rgba(20,6,6,0) 100%)",
          }}
        />

        {/* bande latérale : catégorie et prix en vertical (comme les billets imprimés) */}
        <div style={{ position: "absolute", top: 0, left: 0, width: STRIPE, height, display: "flex", background: bg }} />
        {/* texte vertical : l'élément reste dans l'image avant rotation (le moteur coupe avant de pivoter), pivot en haut à gauche */}
        <div
          style={{
            position: "absolute",
            top: (height + VERT_LEN) / 2,
            left: 0,
            width: VERT_LEN,
            height: STRIPE,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transformOrigin: "top left",
            transform: "rotate(-90deg)",
            color: fg,
            fontSize: 23,
            fontWeight: 700,
            letterSpacing: 2,
            textTransform: "uppercase",
            whiteSpace: "nowrap",
            overflow: "hidden",
          }}
        >
          {`${d.category}  ·  ${d.price}`}
        </div>
        <div style={{ position: "absolute", top: 0, left: STRIPE, width: 6, height, display: "flex", background: "#FFFFFF" }} />

        {/* titre */}
        <div style={{ position: "absolute", top: 0, left: STRIPE + 6, width: width - STRIPE - 6, height: height - 200, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "40px 40px 20px 36px" }}>
          <div style={{ display: "flex", fontSize: 32, fontWeight: 700, color: "#fff" }}>
            Tik<span style={{ color: "#ff4a47" }}>Afrik</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 520 }}>
            <div style={{ display: "flex", fontSize: titleSize, fontWeight: 700, lineHeight: 1.05, color: "#fff" }}>{d.title}</div>
            {d.artists && (
              <div style={{ display: "flex", marginTop: 16, fontSize: 24, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase", color: "#f5c451" }}>{d.artists}</div>
            )}
          </div>
        </div>

        {/* cartouche de prix, à la couleur de la catégorie */}
        <div
          style={{
            position: "absolute",
            top: height - 26 - 168,
            left: plateLeft,
            width: plateWidth,
            height: 168,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 30px",
            background: bg,
            border: `3px solid ${accent}`,
            borderRadius: 16,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 22, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase", color: accent }}>{d.category}</div>
            <div style={{ display: "flex", marginTop: 4, fontSize: d.price.length > 12 ? 50 : 58, fontWeight: 700, color: fg }}>{d.price}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", maxWidth: 270 }}>
            <div style={{ display: "flex", padding: "9px 16px", borderRadius: 999, background: accent, color: fg === "#FFFFFF" ? "#1C0A04" : fg === "#2A1A05" ? "#FFFFFF" : "#1C0A04", fontSize: 19, fontWeight: 700 }}>{d.dateLine}</div>
            <div style={{ display: "flex", marginTop: 10, fontSize: 19, color: fg, textAlign: "right" }}>{d.place}</div>
          </div>
        </div>
      </div>
    ),
    { width, height, fonts },
  );
  return Buffer.from(await res.arrayBuffer());
}
