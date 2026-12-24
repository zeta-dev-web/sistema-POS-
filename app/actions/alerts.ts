"use server";

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { LowStockItem } from "@/lib/types";

/**
 * Productos activos en el mínimo o por debajo. Se ordenan por cuánto falta:
 * primero los que están más lejos del mínimo.
 */
export async function getLowStockAlerts(): Promise<LowStockItem[]> {
  const user = await requireAdmin();
  const { tenant } = user;


  const products = await prisma.product.findMany({
    where: { tenantId: tenant.id, active: true, deletedAt: null },
    orderBy: { name: "asc" },
  });

  return products
    .filter((product) => Number(product.stock) <= Number(product.minStock))
    .map((product) => ({
      id: product.id,
      name: product.name,
      stock: Number(product.stock),
      minStock: Number(product.minStock),
      unit: product.unit === "KG" ? ("KG" as const) : ("UNIT" as const),
    }))
    .sort((a, b) => a.stock - a.minStock - (b.stock - b.minStock));
}
