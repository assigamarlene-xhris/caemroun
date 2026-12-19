"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Sur téléphone, les tableaux de l'admin s'affichent en cartes (voir globals.css).
 * Ce composant copie le titre de chaque colonne dans un attribut `data-label` de chaque cellule,
 * que le CSS affiche devant la valeur. Aucune page n'a besoin d'être modifiée : tout tableau `.table-admin` est géré,
 * y compris ceux qui apparaissent après un changement de page.
 */
export function ResponsiveTables() {
  const path = usePathname();

  useEffect(() => {
    let frame = 0;
    const label = () => {
      document.querySelectorAll<HTMLTableElement>("table.table-admin").forEach((table) => {
        const heads = Array.from(table.querySelectorAll("thead th")).map((th) => (th.textContent ?? "").trim());
        table.querySelectorAll("tbody tr").forEach((tr) => {
          Array.from(tr.children).forEach((cell, i) => {
            if (cell instanceof HTMLElement && !cell.hasAttribute("colspan") && cell.dataset.label !== (heads[i] ?? "")) {
              cell.dataset.label = heads[i] ?? "";
            }
          });
        });
      });
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(label);
    };
    label();
    const observer = new MutationObserver(schedule); // seuls les ajouts / retraits de lignes déclenchent un nouveau calcul
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [path]);

  return null;
}
