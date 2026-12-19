"use client";

/** Boutons du reçu : imprimer / enregistrer en PDF, et télécharger en image pour l'envoyer par WhatsApp. */
export function PrintButtons({ imageHref, filename }: { imageHref: string; filename: string }) {
  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <button type="button" onClick={() => window.print()} className="btn btn-primary flex-1">
        Imprimer / PDF
      </button>
      <a href={imageHref} download={filename} className="btn btn-ghost flex-1">
        Télécharger l'image
      </a>
    </div>
  );
}
