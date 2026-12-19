import type { ReactNode } from "react";

/** En-tête de page de l'admin : titre, sous-titre, actions à droite */
export function PageHeader({ title, description, actions, back }: { title: string; description?: string; actions?: ReactNode; back?: ReactNode }) {
  return (
    <header className="mb-5 sm:mb-6">
      {back && <div className="mb-2 text-[13px]">{back}</div>}
      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[20px] font-bold tracking-tight text-slate-900 sm:text-[22px]">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-slate-500">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 [&>.btn]:flex-1 sm:[&>.btn]:flex-none">{actions}</div>}
      </div>
    </header>
  );
}

/** Bloc de formulaire avec titre et explication à gauche (sur grand écran) */
export function Section({ title, description, children, id }: { title: string; description?: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="grid gap-4 lg:grid-cols-[240px_1fr] lg:gap-8">
      <div>
        <h2 className="text-[14px] font-semibold text-slate-900">{title}</h2>
        {description && <p className="mt-1 text-[13px] leading-relaxed text-slate-500">{description}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export function StatCard({ label, value, hint, tone = "default" }: { label: string; value: string; hint?: string; tone?: "default" | "warn" }) {
  return (
    <div className="card">
      <p className="text-[12px] font-medium text-slate-500">{label}</p>
      <p className={`mt-1 text-[19px] font-bold tracking-tight sm:mt-1.5 sm:text-[24px] ${tone === "warn" ? "text-amber-600" : "text-slate-900"}`}>{value}</p>
      {hint && <p className="mt-0.5 text-[12px] text-slate-500">{hint}</p>}
    </div>
  );
}

const PILL = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  gray: "bg-slate-100 text-slate-600 ring-slate-200",
  blue: "bg-blue-50 text-blue-700 ring-blue-200",
} as const;

export function Pill({ tone = "gray", children }: { tone?: keyof typeof PILL; children: ReactNode }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${PILL[tone]}`}>{children}</span>;
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="text-[14px] font-semibold text-slate-900">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-sm text-[13px] text-slate-500">{children}</div>}
    </div>
  );
}
