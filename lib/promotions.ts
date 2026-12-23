import { money } from "./format";
import { lineTotalCents, toCents } from "./money";

export const labels = {
  PERCENT: "Descuento porcentual",
  PRICE: "Precio especial",
  PACK: "Por cantidad",
  COMBO: "Combo",
  BULK: "Mayorista",
};
export type Part = { productId: string; quantity: number };
export type Offer = {
  id: string;
  name: string;
  kind: keyof typeof labels;
  value: number;
  parts: Part[];
};
export type PriceLine = Part & { price: number };
export type Catalog = { prices: Record<string, number>; offers: Offer[] };
export type Applied = {
  promotionId: string;
  name: string;
  applications: number;
  discount: number;
  net: number;
  detail: Part[];
};
export function caption(p: Offer) {
  const n = p.parts[0].quantity;
  switch (p.kind) {
    case "PERCENT":
      return p.value + "% de descuento";
    case "PRICE":
      return money(p.value);
    case "PACK":
      return n + " por " + money(p.value);
    case "BULK":
      return "Desde " + n + " a " + money(p.value) + " c/u";
    case "COMBO":
      return "Combo por " + money(p.value);
  }
}

export function offerPrice(p: Offer, prices: Record<string, number>) {
  const list = p.parts.reduce(
    (sum, part) => sum + toCents(prices[part.productId]) * part.quantity,
    0,
  );
  const net =
    p.kind === "PERCENT"
      ? list - Math.round((list * toCents(p.value)) / 10000)
      : toCents(p.value) * (p.kind === "BULK" ? p.parts[0].quantity : 1);
  return { list, net };
}

type Plan = { saved: number; picks: { offer: Offer; times: number }[] };
const empty: Plan = { saved: 0, picks: [] };

// Cada combo consume sus componentes. Los grupos de un solo producto se
// resuelven por cantidad restante, incluyendo la alternativa de pagar lista.
export function priceCart(lines: PriceLine[], offers: Offer[]) {
  const prices = Object.fromEntries(lines.map((l) => [l.productId, l.price]));
  const quantities = Object.fromEntries(
    lines.map((l) => [l.productId, l.quantity]),
  );
  const subtotal = lines.reduce(
    (sum, l) => sum + lineTotalCents(toCents(l.price), l.quantity),
    0,
  );
  const discounts: Record<string, number> = {};
  const applied: Applied[] = [];
  const usable = offers
    .filter((p) =>
      p.parts.every(
        (c) =>
          quantities[c.productId] >= c.quantity ||
          (quantities[c.productId] > 0 &&
            (p.kind === "PERCENT" || p.kind === "PRICE")),
      ),
    )
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const combos = usable.filter((p) => p.kind === "COMBO");
  const singles = new Map<string, Plan[]>();
  for (const line of lines) {
    const id = line.productId;
    const rules = usable.filter(
      (p) => p.kind !== "COMBO" && p.parts[0].productId === id,
    );
    const plans = [empty];
    singles.set(id, plans);
    if (!rules.length) continue;
    const unit = toCents(line.price);
    const packs = rules.filter((p) => p.kind === "PACK");
    const direct = rules.filter((p) => p.kind !== "PACK");
    // Precio por kilo: se descuenta sobre el peso completo, incluso si es fraccionario.
    const limit = Number.isInteger(line.quantity) ? line.quantity : 1;
    for (let i = 1; i <= limit; i++) {
      const qty = limit === 1 ? line.quantity : i;
      let best = plans[i - 1];
      for (const p of direct) {
        if (p.kind === "BULK" && qty < p.parts[0].quantity) continue;
        const base = lineTotalCents(unit, qty);
        const saved =
          p.kind === "PERCENT"
            ? Math.round((base * toCents(p.value)) / 10000)
            : base - lineTotalCents(toCents(p.value), qty);
        if (saved > best.saved)
          best = { saved, picks: [{ offer: p, times: qty }] };
      }
      for (const p of packs) {
        const n = p.parts[0].quantity;
        if (n > i) continue;
        const prev = plans[i - n];
        const saved = prev.saved + unit * n - toCents(p.value);
        if (saved <= best.saved) continue;
        const picks = prev.picks.filter((x) => x.offer.id !== p.id);
        const times =
          1 + (prev.picks.find((x) => x.offer.id === p.id)?.times ?? 0);
        best = { saved, picks: [...picks, { offer: p, times }] };
      }
      plans.push(best);
    }
  }
  function remaining(ids: string[]) {
    const plan: Plan = { saved: 0, picks: [] };
    for (const id of ids) {
      const plans = singles.get(id)!;
      const pick =
        plans[Number.isInteger(quantities[id]) ? quantities[id] : 1] ?? empty;
      plan.saved += pick.saved;
      plan.picks.push(...pick.picks);
    }
    return plan;
  }
  // Separar conjuntos independientes evita multiplicar alternativas sin relación.
  const pending = new Set(combos);
  const free = new Set(Object.keys(prices));
  const picks: Plan["picks"] = [];
  let work = 0;
  while (pending.size) {
    const ids = new Set<string>([
      pending.values().next().value!.parts[0].productId,
    ]);
    const group: Offer[] = [];
    for (const id of ids) {
      free.delete(id);
      for (const p of pending)
        if (p.parts.some((c) => c.productId === id)) {
          pending.delete(p);
          group.push(p);
          p.parts.forEach((c) => ids.add(c.productId));
        }
    }
    const keys = [...ids];
    const memo = new Map<string, Plan>();
    function solve(index: number): Plan {
      if (++work > 60000)
        throw new Error(
          "Demasiadas combinaciones. Dividí la venta o pausá promociones superpuestas.",
        );
      if (index === group.length) return remaining(keys);
      const key = index + ":" + keys.map((id) => quantities[id]).join(",");
      const known = memo.get(key);
      if (known) return known;
      const offer = group[index];
      const { list, net } = offerPrice(offer, prices);
      const max = Math.min(
        ...offer.parts.map((c) =>
          Math.floor(quantities[c.productId] / c.quantity),
        ),
      );
      let best = solve(index + 1);
      if (list > net)
        for (let times = 1; times <= max; times++) {
          for (const c of offer.parts)
            quantities[c.productId] -= times * c.quantity;
          const rest = solve(index + 1);
          for (const c of offer.parts)
            quantities[c.productId] += times * c.quantity;
          const saved = rest.saved + times * (list - net);
          if (saved > best.saved)
            best = { saved, picks: [...rest.picks, { offer, times }] };
        }
      memo.set(key, best);
      return best;
    }
    picks.push(...solve(0).picks);
  }
  picks.push(...remaining([...free]).picks);
  for (const { offer: p, times } of picks) {
    const single = p.kind !== "COMBO" && p.kind !== "PACK";
    const detail = p.parts.map((c) => ({
      productId: c.productId,
      quantity: single ? times : times * c.quantity,
    }));
    const amounts = detail.map((c) =>
      lineTotalCents(toCents(prices[c.productId]), c.quantity),
    );
    const base = amounts.reduce((a, b) => a + b, 0);
    const discount =
      p.kind === "PERCENT"
        ? Math.round((base * toCents(p.value)) / 10000)
        : base - lineTotalCents(toCents(p.value), times);
    let allocated = 0,
      running = 0;
    detail.forEach((c, i) => {
      running += amounts[i];
      const share =
        i === detail.length - 1
          ? discount
          : Math.round(discount * (running / base));
      discounts[c.productId] =
        (discounts[c.productId] ?? 0) + share - allocated;
      allocated = share;
    });
    applied.push({
      promotionId: p.id,
      name: p.name,
      applications: single ? 1 : times,
      discount,
      net: base - discount,
      detail,
    });
  }
  const discount = applied.reduce((sum, a) => sum + a.discount, 0);
  return { subtotal, discount, total: subtotal - discount, discounts, applied };
}
