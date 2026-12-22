import { resetPinAction } from "../actions";
import { AuthShell, PinField, submit } from "../AuthShell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Nouveau code", robots: { index: false, follow: false } };

export default function Page({ searchParams }: { searchParams: { jeton?: string; err?: string } }) {
  return (
    <AuthShell title="Choisir un nouveau code" err={searchParams.err}>
      <form action={resetPinAction} className="mt-5 space-y-4">
        <input type="hidden" name="jeton" value={searchParams.jeton ?? ""} />
        <PinField label="Nouveau code à 4 chiffres" isNew />
        <PinField name="pin2" label="Répétez le code" isNew />
        <button className={submit}>Enregistrer</button>
      </form>
    </AuthShell>
  );
}
