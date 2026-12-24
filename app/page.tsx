import { catalogFor } from "@/lib/catalog";
import { PosShell } from "@/components/pos/pos-shell";
import { SetupNotice } from "@/components/pos/setup-notice";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { ProductDTO, TenantDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function CajaPage() {
  const user = await requireAdmin();
  const { tenant } = user;
  try {
    const products = await prisma.product.findMany({
      where: { tenantId: tenant.id, active: true, deletedAt: null },
      orderBy: { name: "asc" },
    });

    const catalog = await catalogFor(tenant.id, products);
    const tenantDTO: TenantDTO = {
      name: tenant.name,
      cvu: tenant.cvu,
      alias: tenant.alias,
      holderName: tenant.holderName,
    };

    const productDTOs: ProductDTO[] = products.map((product) => ({
      id: product.id,
      name: product.name,
      description: product.description,
      barcode: product.barcode,
      unit: product.unit === "KG" ? "KG" : "UNIT",
      price: Number(product.price),
      stock: Number(product.stock),
    }));

    return (
      <PosShell
        offers={catalog.offers}
        catalogId={catalog.id}
        tenant={tenantDTO}
        cashierName={user.name}
        expiresAt={user.expiresAt}
        products={productDTOs}
      />
    );
  } catch {
    return (
      <SetupNotice
        title="No se pudo conectar a la base"
        detail="Intentá nuevamente en unos minutos."
      />
    );
  }
}
