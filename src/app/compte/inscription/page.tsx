import Link from "next/link";
import { registerCustomerAction } from "../actions";
import { AuthShell, Field, PinField, submit } from "../AuthShell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Créer un compte", robots: { index: false, follow: false } };

export default function Page({ searchParams }: { searchParams: { err?: string } }) {
  return (
    <AuthShell title="Créer un compte" intro="Retrouvez vos billets au même endroit. Le compte est facultatif pour acheter." err={searchParams.err}>
      <form action={registerCustomerAction} className="space-y-4">
        <Field label="Nom complet" name="name" autoComplete="name" />
        <Field label="Adresse e-mail" name="email" type="email" autoComplete="email" />
        <PinField isNew />
        <PinField name="pin2" label="Répétez le code" isNew />
        <button className={submit}>Créer mon compte</button>
      </form>
      <Link href="/compte/connexion" className="mt-5 block py-2 text-center text-[14px] font-semibold text-brand">J’ai déjà un compte</Link>
    </AuthShell>
  );
}
