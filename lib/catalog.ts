import { createHash } from "node:crypto";
import { prisma } from "./prisma";
import { offerPrice, type Catalog } from "./promotions";

export async function loadOffers(tenantId: string) {
  const rows = await prisma.promotion.findMany({
    where: { tenantId, archived: false },
    orderBy: { id: "asc" },
    include: {
      parts: {
        select: { productId: true, quantity: true },
        orderBy: { productId: "asc" },
      },
    },
  });
  return rows.map(({ id, name, kind, value, parts, active, updatedAt }) => ({
    id,
    name,
    kind,
    value: Number(value),
    parts,
    active,
    version: updatedAt.toISOString(),
  }));
}

export async function eligibleCatalog(
  tenantId: string,
  products: { id: string; price: unknown; unit: string }[],
) {
  const prices = Object.fromEntries(
    products
      .map((p) => [p.id, Number(p.price)])
      .sort(([a], [b]) => String(a).localeCompare(String(b))),
  );
  const units = new Map(products.map((p) => [p.id, p.unit]));
  const offers = (await loadOffers(tenantId)).filter((p) => {
    if (
      !p.active ||
      !p.parts.every(
        (c) =>
          units.has(c.productId) &&
          (units.get(c.productId) === "UNIT" ||
            ["PRICE", "PERCENT"].includes(p.kind)),
      )
    )
      return false;
    const { list, net } = offerPrice(p, prices);
    return net > 0 && net < list;
  });
  return { prices, offers };
}

export async function catalogFor(
  tenantId: string,
  products: { id: string; price: unknown; unit: string }[],
) {
  const data: Catalog = await eligibleCatalog(tenantId, products);
  const id = createHash("sha256")
    .update(JSON.stringify([tenantId, data]))
    .digest("hex");
  const existing = await prisma.pricingCatalog.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing)
    await prisma.pricingCatalog.createMany({
      data: [{ id, tenantId, data }],
      skipDuplicates: true,
    });
  return { id, ...data };
}
