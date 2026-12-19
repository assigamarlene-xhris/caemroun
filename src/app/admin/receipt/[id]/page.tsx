import Link from "next/link";
import { notFound } from "next/navigation";
import { Receipt } from "@/components/admin/Receipt";
import { requireAdmin } from "@/lib/auth";
import { getReceiptData } from "@/lib/receipt";
import { PrintButtons } from "./PrintButtons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reçu", robots: { index: false, follow: false } };

export default async function ReceiptPage({ params }: { params: { id: string } }) {
  await requireAdmin();
  const r = await getReceiptData(params.id);
  if (!r) notFound();
  return (
    <div className="admin-root lining min-h-screen bg-[#F4F5F7] px-3 py-5 font-admin print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-[400px] flex-col gap-3 print:hidden">
        <Link href={`/admin/orders/${params.id}`} className="text-[13px] font-medium text-slate-500 hover:text-brand">
          ← Retour à la commande
        </Link>
        <PrintButtons imageHref={`/admin/receipt/${params.id}/image`} filename={`${r.number}.png`} />
      </div>
      <Receipt r={r} />
    </div>
  );
}
