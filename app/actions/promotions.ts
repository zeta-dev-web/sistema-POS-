"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { labels, offerPrice, type Offer } from "@/lib/promotions";

export async function saveOffer(
  input: Offer & { active: boolean; version?: string },
  archive = false,
) {
  const { tenant } = await requireAdmin();
  const tenantId = tenant.id;
  const { id, kind, parts, value, active, version } = input;
  const name = input.name.trim();
  const invalid =
    "Revisá el nombre, los productos, las cantidades y el precio.";
  if (!Array.isArray(parts) || (archive && !id)) return invalid;
  if (!archive) {
    if (
      !name ||
      name.length > 80 ||
      !Object.hasOwn(labels, kind) ||
      typeof active !== "boolean" ||
      !Number.isFinite(value) ||
      value <= 0 ||
      value > 99999999 ||
      Number(value.toFixed(2)) !== value ||
      (kind === "PERCENT" && value >= 100) ||
      !Array.isArray(parts) ||
      (kind === "COMBO"
        ? parts.length < 2 || parts.length > 12
        : parts.length !== 1) ||
      new Set(parts.map((c) => c.productId)).size !== parts.length ||
      parts.some(
        (c) =>
          !Number.isInteger(c.quantity) ||
          c.quantity < 1 ||
          c.quantity > 999 ||
          (["PACK", "BULK"].includes(kind) && c.quantity < 2) ||
          (["PERCENT", "PRICE"].includes(kind) && c.quantity !== 1),
      )
    )
      return invalid;
    const products = await prisma.product.findMany({
      where: { tenantId, id: { in: parts.map((c) => c.productId) }, deletedAt: null },
    });
    if (products.length !== parts.length) return invalid;
    if (
      active &&
      (products.some((p) => !p.active) ||
        (products.some((p) => p.unit === "KG") &&
          !["PRICE", "PERCENT"].includes(kind)))
    )
      return "Elegí productos activos y por unidad para grupos y combos.";
    const { list, net } = offerPrice(
      input,
      Object.fromEntries(products.map((p) => [p.id, Number(p.price)])),
    );
    if (active && (net >= list || net <= 0))
      return "La oferta debe ser menor al precio normal y mayor a cero.";
  }
  const data = {
    name,
    kind,
    value,
    active,
    parts: {
      create: parts.map(({ productId, quantity }) => ({ productId, quantity })),
    },
  };
  try {
    if (id) {
      if (!version) return invalid;
      await prisma.promotion.update({
        where: { id, tenantId, archived: false, updatedAt: new Date(version) },
        data: archive
          ? { archived: true, active: false }
          : { ...data, parts: { deleteMany: {}, ...data.parts } },
      });
    } else if (!archive)
      await prisma.promotion.create({ data: { tenantId, ...data } });
  } catch {
    return "No se pudo guardar. Actualizá la página y revisá los cambios.";
  }
  revalidatePath("/", "layout");
  return "";
}
