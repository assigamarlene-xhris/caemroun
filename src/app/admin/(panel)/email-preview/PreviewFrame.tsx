"use client";

import { useState } from "react";

/** Affiche l'e-mail dans un cadre ordinateur ou téléphone. */
export function PreviewFrame({ src }: { src: string }) {
  const [mobile, setMobile] = useState(false);
  return (
    <div>
      <div className="mb-3 inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-[13px] font-semibold">
        {[
          [false, "Ordinateur"],
          [true, "Téléphone"],
        ].map(([m, label]) => (
          <button
            key={String(label)}
            type="button"
            onClick={() => setMobile(m as boolean)}
            aria-pressed={mobile === m}
            className={`rounded-md px-3 py-1.5 transition ${mobile === m ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}
          >
            {label as string}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-200/60 p-3">
        <iframe
          key={src + String(mobile)}
          src={src}
          title="Aperçu de l'e-mail"
          className="mx-auto block h-[760px] rounded-lg border-0 bg-white shadow-sm"
          style={{ width: mobile ? 390 : 680, maxWidth: "100%" }}
        />
      </div>
    </div>
  );
}
