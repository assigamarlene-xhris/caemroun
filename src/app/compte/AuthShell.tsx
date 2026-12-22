import { Flash } from "@/components/Flash";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export function AuthShell({ title, intro, ok, err, children }: { title: string; intro?: string; ok?: string; err?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F6F7F8] font-admin text-ink">
      <SiteHeader />
      <main className="mx-auto max-w-md px-4 py-8">
        <h1 className="text-[24px] font-extrabold">{title}</h1>
        {intro && <p className="mb-5 mt-1 text-[14px] text-mute">{intro}</p>}
        <Flash ok={ok} err={err} />
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

const input = "mt-1 w-full rounded-xl border-2 border-gray-200 bg-white px-4 py-3 text-[16px] outline-none focus:border-brand";

export function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-[14px] font-semibold">
      {label}
      <input required {...props} className={input} />
    </label>
  );
}

export function PinField({ name = "pin", label = "Code à 4 chiffres", isNew = false }: { name?: string; label?: string; isNew?: boolean }) {
  return <Field label={label} name={name} type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} minLength={4} autoComplete={isNew ? "new-password" : "current-password"} />;
}

export const submit = "min-h-12 w-full rounded-full bg-brand text-[15px] font-bold text-white";
