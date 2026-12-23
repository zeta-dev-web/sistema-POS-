import { fromCents, lineTotalCents, toCents } from "./money";
import type { Applied, Offer, Part } from "./promotions";
import type { CartLine } from "./types";

type CartRow = {
  key: string;
  name: string;
  quantity: number;
  unit: CartLine["unit"];
  total: number;
  parts: Part[];
  offer?: Offer;
};

// Cada fila consume únicamente las cantidades asignadas por el cálculo de precios.
export function cartRows(lines: CartLine[], offers: Offer[], applied: Applied[]) {
  const remaining = new Map(lines.map(l => [l.productId, l.quantity]));
  const rows: CartRow[] = [];
  for (const sale of applied) {
    const offer = offers.find(p => p.id === sale.promotionId)!;
    const grouped = offer.kind === "PACK" || offer.kind === "COMBO";
    const first = sale.detail[0];
    const source = lines.find(l => l.productId === first.productId)!;
    for (const part of sale.detail) {
      remaining.set(part.productId, remaining.get(part.productId)! - part.quantity);
    }
    rows.push({
      key: "promo-" + offer.id,
      name: sale.name,
      quantity: grouped ? sale.applications : first.quantity,
      unit: grouped ? "UNIT" : source.unit,
      total: fromCents(sale.net),
      parts: grouped ? offer.parts : [{ productId: first.productId, quantity: 1 }],
      offer,
    });
  }
  for (const line of lines) {
    const quantity = remaining.get(line.productId)!;
    if (quantity <= 0) continue;
    rows.push({
      key: line.productId,
      name: line.name,
      quantity,
      unit: line.unit,
      total: fromCents(lineTotalCents(toCents(line.price), quantity)),
      parts: [{ productId: line.productId, quantity: 1 }],
    });
  }
  return rows;
}

export function adjustRow(lines: CartLine[], row: CartRow, delta: number) {
  const amount = Math.max(-row.quantity, delta);
  return lines.map(line => {
    const part = row.parts.find(p => p.productId === line.productId);
    if (!part) return line;
    const quantity = Math.round((line.quantity + part.quantity * amount) * 1000) / 1000;
    return { ...line, quantity };
  }).filter(line => line.quantity > 0);
}
