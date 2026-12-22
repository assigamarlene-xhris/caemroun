import { ImageResponse } from "next/og";

// Image de partage par défaut (WhatsApp, Facebook, X, LinkedIn…) : 1200 × 630
export const alt = "Tick237 — Billetterie en ligne au Cameroun";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const pill = (label: string) => (
  <div style={{ display: "flex", padding: "10px 22px", borderRadius: 999, background: "rgba(255,255,255,0.12)", color: "#fff", fontSize: 26 }}>{label}</div>
);

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          background: "linear-gradient(135deg, #5c0b19 0%, #3b0711 55%, #1c0308 100%)",
          color: "#fff",
          position: "relative",
        }}
      >
        {/* ticket décoratif */}
        <div
          style={{
            position: "absolute",
            right: 64,
            top: 130,
            width: 280,
            height: 370,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            borderRadius: 28,
            background: "#0b0b0d",
            border: "2px solid rgba(255,255,255,0.14)",
            transform: "rotate(7deg)",
            padding: 30,
          }}
        >
          <div style={{ display: "flex", fontSize: 26, color: "#ff4a47" }}>ADMIT ONE</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 40, color: "#fff" }}>Votre ticket</div>
            <div style={{ display: "flex", marginTop: 6, fontSize: 24, color: "#a1a1aa" }}>QR code par e-mail</div>
          </div>
          <div style={{ display: "flex", height: 70, borderRadius: 12, background: "#dc3330" }} />
        </div>

        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 64, height: 64, borderRadius: 16, background: "#dc3330", fontSize: 40 }}>T</div>
          <div style={{ display: "flex", marginLeft: 18, fontSize: 48 }}>Tick237</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", maxWidth: 700 }}>
          <div style={{ display: "flex", fontSize: 66, lineHeight: 1.1 }}>Vos tickets d'événements au Cameroun</div>
          <div style={{ display: "flex", marginTop: 20, fontSize: 30, color: "#f1c9cd" }}>Concerts, soirées, festivals.</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: 14 }}>
            {pill("MTN MoMo")}
            {pill("Orange Money")}
            {pill("Carte bancaire")}
          </div>
          <div style={{ display: "flex", fontSize: 32, color: "#f1c9cd" }}>tikafrik.store</div>
        </div>
      </div>
    ),
    size,
  );
}
