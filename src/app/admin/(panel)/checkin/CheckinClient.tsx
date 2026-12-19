"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { CheckinResult } from "@/app/admin/actions";

// Détecteur de QR natif (Chrome / Android). Absent sur certains navigateurs : la saisie manuelle reste disponible.
type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };
declare global {
  interface Window {
    BarcodeDetector?: new (opts: { formats: string[] }) => Detector;
  }
}

export function CheckinClient({ action }: { action: (code: string) => Promise<CheckinResult> }) {
  const [code, setCode] = useState("");
  const [result, setResult] = useState<CheckinResult | null>(null);
  const [pending, startTransition] = useTransition();
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const resultRef = useRef<HTMLDivElement>(null);

  // le résultat reste visible sans avoir à défiler, même avec la caméra ouverte
  useEffect(() => {
    if (result) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [result]);

  const validate = (value: string) => {
    const v = value.trim();
    if (!v) return;
    startTransition(async () => {
      const r = await action(v);
      setResult(r);
      setCode("");
      // retour au toucher : un coup bref = entrée autorisée, trois coups = refusé
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(r.ok ? 80 : [120, 60, 120, 60, 120]);
    });
  };

  useEffect(() => {
    if (!scanning) return;
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;

    (async () => {
      if (!window.BarcodeDetector) {
        setScanError("Le scan par caméra n'est pas pris en charge par ce navigateur. Saisissez le code manuellement.");
        setScanning(false);
        return;
      }
      try {
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        const tick = async () => {
          if (stopped) return;
          try {
            const found = await detector.detect(video);
            const value = found[0]?.rawValue;
            const now = Date.now();
            if (value && (value !== lastRef.current.code || now - lastRef.current.at > 4000)) {
              lastRef.current = { code: value, at: now };
              validate(value);
            }
          } catch {
            /* image pas prête */
          }
          timer = setTimeout(tick, 400);
        };
        tick();
      } catch {
        setScanError("Impossible d'accéder à la caméra. Autorisez-la ou saisissez le code manuellement.");
        setScanning(false);
      }
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning]);

  return (
    <div className="space-y-4">
      {/* résultat du dernier scan : en haut, grand, lisible à bout de bras */}
      {result && (
        <div
          ref={resultRef}
          role="status"
          aria-live="assertive"
          className={`rounded-2xl p-5 text-center shadow-sm sm:p-6 ${result.ok ? "bg-green-600 text-white" : "bg-red-600 text-white"}`}
        >
          <p className="text-[26px] font-extrabold leading-tight">{result.message}</p>
          {result.ticket && (
            <div className="mt-3 space-y-0.5 text-[14px] opacity-95">
              <p className="text-[20px] font-bold uppercase">{result.ticket.type}</p>
              <p>{result.ticket.event}</p>
              {result.ticket.holder && <p>{result.ticket.holder}</p>}
              {result.ticket.usedAt && <p>Scanné le {result.ticket.usedAt}</p>}
              <p className="font-mono">{result.ticket.code}</p>
            </div>
          )}
        </div>
      )}

      <div className="card">
        <button
          className={`btn w-full py-3.5 text-[15px] ${scanning ? "btn-ghost" : "btn-primary"}`}
          onClick={() => {
            setScanError(null);
            setScanning((s) => !s);
          }}
        >
          {scanning ? "Arrêter la caméra" : "Scanner un QR code avec la caméra"}
        </button>
        {scanError && <p className="mt-3 text-[13px] font-semibold text-red-700">{scanError}</p>}
        {scanning && <video ref={videoRef} playsInline muted className="mt-3 aspect-square w-full rounded-lg bg-black object-cover" />}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          validate(code);
        }}
        className="card"
      >
        <label htmlFor="manual-code" className="label">Ou saisir le code du ticket</label>
        <div className="flex gap-2">
          <input
            id="manual-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="TKT-XXXXXXXXXX"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            autoComplete="off"
            className="input font-mono"
          />
          <button className="btn btn-primary shrink-0" disabled={pending}>
            {pending ? "…" : "Valider"}
          </button>
        </div>
      </form>
    </div>
  );
}
