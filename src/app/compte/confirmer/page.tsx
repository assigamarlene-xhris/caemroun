import { confirmCustomerAction } from "../actions";
import { AuthShell, PinField, submit } from "../AuthShell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Activer mon compte", robots: { index: false, follow: false } };

export default function Page({ searchParams }: { searchParams: { jeton?: string; err?: string } }) {
  return (
    <AuthShell title="Activer mon compte" intro="Saisissez le code à 4 chiffres choisi à l’inscription." err={searchParams.err}>
      <form action={confirmCustomerAction} className="space-y-4">
        <input type="hidden" name="jeton" value={searchParams.jeton ?? ""} />
        <PinField />
        <button className={submit}>Activer mon compte</button>
      </form>
    </AuthShell>
  );
}
