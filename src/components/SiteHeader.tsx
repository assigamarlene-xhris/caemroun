import Link from "next/link";
import { Logo } from "@/components/Logo";
import { SiteMenu } from "@/components/SiteMenu";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getCustomer } from "@/lib/customer-auth";

export async function SiteHeader() {
  const customer = await getCustomer();
  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white print:hidden">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" aria-label="Tick237, accueil"><Logo /></Link>
        <div className="flex items-center gap-2">
          <ThemeToggle className="h-11 w-11" />
          <SiteMenu name={customer?.name ?? null} />
        </div>
      </div>
    </header>
  );
}
