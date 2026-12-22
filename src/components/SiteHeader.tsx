import { MainNav } from "@/components/MainNav";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { SiteMenu } from "@/components/SiteMenu";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getCustomer } from "@/lib/customer-auth";

export async function SiteHeader() {
  const customer = await getCustomer();
  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white print:hidden">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 lg:h-[76px] lg:px-8">
        <div className="flex items-center gap-3">
          <SiteMenu name={customer?.name ?? null} />
          <Link href="/" aria-label="Tick237, accueil"><Logo /></Link>
        </div>
        <MainNav />
        <div className="flex items-center gap-2">
          <ThemeToggle className="h-11 w-11" />
          {customer ? (
            <Link href="/compte" className="hidden min-h-11 items-center rounded-full bg-brand px-5 text-[14px] font-bold text-white lg:flex">Mes billets</Link>
          ) : (
            <>
              <Link href="/compte/connexion" className="hidden min-h-11 items-center rounded-full border border-gray-300 px-5 text-[14px] font-semibold xl:flex">Se connecter</Link>
              <Link href="/compte/inscription" className="hidden min-h-11 items-center rounded-full bg-brand px-5 text-[14px] font-bold text-white lg:flex">Créer un compte</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
