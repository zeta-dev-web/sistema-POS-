import { AppHeader } from "@/components/app-header";
import { requireAdmin } from "@/lib/auth";
import { loadOffers } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";
import { Promotions } from "./promotions";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ producto?: string }>;
}) {
  const user = await requireAdmin();
  const tenantId = user.tenant.id;
  const [offers, products, params] = await Promise.all([
    loadOffers(tenantId),
    prisma.product.findMany({ where: { tenantId, deletedAt: null }, orderBy: { name: "asc" } }),
    searchParams,
  ]);
  return (
    <div className="relative z-10 min-h-dvh">
      <AppHeader tenantName={user.tenant.name} expiresAt={user.expiresAt} />
      <Promotions
        offers={offers}
        initial={params.producto}
        products={products.map((p) => ({
          id: p.id,
          name: p.name,
          price: Number(p.price),
          stock: Number(p.stock),
          active: p.active,
          unit: p.unit,
          barcode: p.barcode,
        }))}
      />
    </div>
  );
}
