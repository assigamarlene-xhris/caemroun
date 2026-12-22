import Link from "next/link";
import { redirect } from "next/navigation";
import { getCustomer } from "@/lib/customer-auth";
import { loginCustomerAction } from "../actions";
import { AuthShell, Field, PinField, submit } from "../AuthShell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Se connecter", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: { ok?: string; err?: string } }) {
  if (await getCustomer()) redirect("/compte");
  return (
    <AuthShell title="Se connecter" ok={searchParams.ok} err={searchParams.err}>
      <form action={loginCustomerAction} className="mt-5 space-y-4">
        <Field label="Adresse e-mail" name="email" type="email" autoComplete="username" />
        <PinField />
        <button className={submit}>Se connecter</button>
      </form>
      <div className="mt-4 flex justify-between text-[14px] font-semibold text-brand">
        <Link href="/compte/oubli" className="py-2">Code oublié</Link>
        <Link href="/compte/inscription" className="py-2">Créer un compte</Link>
      </div>
    </AuthShell>
  );
}
