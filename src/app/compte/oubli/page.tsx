import { forgotPinAction } from "../actions";
import { AuthShell, Field, submit } from "../AuthShell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Code oublié", robots: { index: false, follow: false } };

export default function Page({ searchParams }: { searchParams: { err?: string } }) {
  return (
    <AuthShell title="Code oublié" intro="Nous vous envoyons un lien pour choisir un nouveau code." err={searchParams.err}>
      <form action={forgotPinAction} className="space-y-4">
        <Field label="Adresse e-mail" name="email" type="email" autoComplete="email" />
        <button className={submit}>Recevoir le lien</button>
      </form>
    </AuthShell>
  );
}
