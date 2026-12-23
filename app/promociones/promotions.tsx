"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { saveOffer } from "@/app/actions/promotions";
import { money } from "@/lib/format";
import { labels, caption, offerPrice, type Offer } from "@/lib/promotions";

type Row = Offer & { active: boolean; version?: string };
type Product = {
  id: string;
  name: string;
  unit: string;
  active: boolean;
  price: number;
  stock: number;
  barcode: string | null;
};
const field =
  "mt-1 w-full rounded-xl border-2 border-ink bg-white p-3 text-base font-semibold";
const button =
  "rounded-lg border-2 border-ink bg-white px-3 py-2 text-sm font-bold hover:bg-paper-2";
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export function Promotions({
  offers,
  products,
  initial,
}: {
  offers: Row[];
  products: Product[];
  initial?: string;
}) {
  const blank = (id = ""): Row => ({
    id: "",
    name: "",
    kind: "PERCENT",
    active: true,
    value: 0,
    parts: [{ productId: id, quantity: 1 }],
  });
  const [draft, set] = useState<Row | null>(initial ? blank(initial) : null);
  const [filter, setFilter] = useState("Todas");
  const [query, search] = useState("");
  const [removing, setRemoving] = useState<Row | null>(null);
  const [error, fail] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!removing) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setRemoving(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [removing]);
  const prices = Object.fromEntries(products.map((p) => [p.id, p.price]));
  const byId = new Map(products.map((p) => [p.id, p]));
  const describe = (p: Offer) =>
    p.parts
      .map(
        (c) =>
          c.quantity +
          " × " +
          (byId.get(c.productId)?.name ?? "Producto inactivo"),
      )
      .join(" + ");
  function edit(next: Row | null) {
    fail("");
    set(next);
    window.scrollTo(0, 0);
    if (initial) window.history.replaceState(null, "", "/promociones");
  }
  function save(p: Row, archive = false) {
    fail("");
    start(async () => {
      try {
        const message = await saveOffer(p, archive);
        if (message) return fail(message);
        try {
          localStorage.setItem("pos.pricing", String(Date.now()));
        } catch {
          /* Almacenamiento bloqueado. */
        }
        edit(null);
      } catch {
        fail("No se pudo confirmar el cambio. Recargá para comprobarlo.");
      }
    });
  }
  const warning = error && (
    <p
      role="alert"
      className="my-3 rounded-lg bg-danger/10 p-3 font-bold text-danger"
    >
      {error}
    </p>
  );
  if (draft) {
    const d = draft;
    const combo = d.kind === "COMBO";
    const grouped = combo || d.kind === "PACK" || d.kind === "BULK";
    const { list, net } = offerPrice(d, prices);
    const conflict = offers.filter(
      (p) =>
        p.active &&
        p.id !== d.id &&
        p.parts.some((c) => d.parts.some((x) => c.productId === x.productId)),
    );
    const patch = (change: Partial<Row>) => set({ ...d, ...change });
    return (
      <main className="mx-auto max-w-2xl px-4 py-6">
        <button
          className="text-sm font-bold underline"
          onClick={() => edit(null)}
        >
          ← Promociones
        </button>
        <h1 className="my-4 text-3xl font-black">
          {d.id ? "Editar" : "Nueva"} promoción
        </h1>
        <form
          className="chunky grid gap-5 rounded-2xl bg-white p-4 font-bold sm:p-6"
          onSubmit={(e) => {
            e.preventDefault();
            save(d);
          }}
        >
          <label>
            Nombre
            <input
              className={field}
              required
              maxLength={80}
              placeholder="Ej. Fernet con Coca"
              value={d.name}
              onChange={(e) => patch({ name: e.target.value })}
            />
          </label>
          <label>
            Tipo de promoción
            <select
              className={field}
              value={d.kind}
              onChange={(e) => {
                const kind = e.target.value as Offer["kind"];
                const first = {
                  productId: d.parts[0].productId,
                  quantity: ["PACK", "BULK"].includes(kind) ? 2 : 1,
                };
                patch({
                  kind,
                  value: 0,
                  parts:
                    kind === "COMBO"
                      ? [first, { productId: "", quantity: 1 }]
                      : [first],
                });
              }}
            >
              {Object.entries(labels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          {grouped && (
            <p className="text-sm text-ink-2">
              {combo
                ? "Elegí dos o más productos por unidad."
                : d.kind === "PACK"
                  ? "El precio se repite por cada grupo completo."
                  : "Al alcanzar el mínimo, el precio se aplica a todas las unidades elegibles."}
            </p>
          )}
          {d.parts.map((part, i) => (
            <div className="flex items-end gap-2" key={i}>
              <label className="min-w-0 flex-1">
                Producto {combo ? i + 1 : ""}
                <select
                  required
                  className={field}
                  value={part.productId}
                  onChange={(e) =>
                    patch({
                      parts: d.parts.map((x, j) =>
                        i === j ? { ...x, productId: e.target.value } : x,
                      ),
                    })
                  }
                >
                  <option value="">Elegir producto</option>
                  {products
                    .filter(
                      (p) =>
                        p.active &&
                        (!grouped || p.unit === "UNIT") &&
                        !d.parts.some(
                          (x, j) => j !== i && x.productId === p.id,
                        ),
                    )
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {money(p.price)}
                        {p.unit === "KG" ? " / kg" : ""}
                      </option>
                    ))}
                </select>
              </label>
              {grouped && (
                <label className="w-20">
                  {d.kind === "BULK" ? "Mínimo" : "Cant."}
                  <input
                    className={field}
                    required
                    type="number"
                    min={combo ? 1 : 2}
                    max={999}
                    value={part.quantity || ""}
                    onChange={(e) =>
                      patch({
                        parts: d.parts.map((x, j) =>
                          i === j
                            ? { ...x, quantity: Number(e.target.value) }
                            : x,
                        ),
                      })
                    }
                  />
                </label>
              )}
              {combo && d.parts.length > 2 && (
                <button
                  type="button"
                  aria-label="Quitar producto"
                  className={button}
                  onClick={() =>
                    patch({ parts: d.parts.filter((_, j) => i !== j) })
                  }
                >
                  ×
                </button>
              )}
            </div>
          ))}
          {combo && d.parts.length < 12 && (
            <button
              type="button"
              className={button}
              onClick={() =>
                patch({ parts: [...d.parts, { productId: "", quantity: 1 }] })
              }
            >
              + Agregar producto
            </button>
          )}
          {d.kind === "PACK" && d.parts[0].productId && (
            <div className="flex gap-2">
              {[2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={button}
                  onClick={() =>
                    patch({
                      parts: [{ ...d.parts[0], quantity: n }],
                      value: Number(
                        (prices[d.parts[0].productId] * (n - 1)).toFixed(2),
                      ),
                    })
                  }
                >
                  {n}×{n - 1}
                </button>
              ))}
              <small>Según el precio actual</small>
            </div>
          )}
          <label>
            {d.kind === "PERCENT"
              ? "Descuento (%)"
              : combo
                ? "Precio del combo ($)"
                : d.kind === "PACK"
                  ? "Precio del grupo ($)"
                  : d.kind === "BULK"
                    ? "Precio por unidad ($)"
                    : "Precio especial por unidad o kg ($)"}
            <input
              className={field}
              type="number"
              inputMode="decimal"
              required
              min="0.01"
              max={d.kind === "PERCENT" ? 99.99 : 99999999}
              step="0.01"
              value={d.value || ""}
              onChange={(e) => patch({ value: Number(e.target.value) })}
            />
          </label>
          {Number.isFinite(list) && d.value > 0 && (
            <div className="rounded-xl bg-paper p-4">
              <p>Precio normal · {money(list / 100)}</p>
              <p className="text-xl">{caption(d)}</p>
              <p
                className={net >= list || net <= 0 ? "text-danger" : "text-ok"}
              >
                {net >= list || net <= 0
                  ? "Revisá el precio de la oferta"
                  : "Total " +
                    money(net / 100) +
                    " · Ahorro " +
                    money((list - net) / 100) +
                    " (" +
                    (((list - net) * 100) / list).toFixed(1) +
                    "%)"}
              </p>
            </div>
          )}
          {conflict.length > 0 && (
            <p className="text-sm text-cash">
              Coincide con {conflict.map((p) => p.name).join(", ")}. Se aplica
              la combinación más económica sin repetir unidades.
            </p>
          )}
          <label>
            <input
              type="checkbox"
              className="size-5 align-middle accent-ok"
              checked={d.active}
              onChange={(e) => patch({ active: e.target.checked })}
            />{" "}
            Activa hasta que la pauses
          </label>
          {warning}
          <button className="btn btn-ok h-14" disabled={pending}>
            {pending ? "Guardando…" : "Guardar promoción"}
          </button>
        </form>
      </main>
    );
  }
  const visible = offers.filter(
    (p) =>
      (filter === "Todas" || p.active === (filter === "Activas")) &&
      normalize(p.name + " " + describe(p)).includes(normalize(query)),
  );
  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-black">Promociones</h1>
        {products.some((p) => p.active) ? (
          <button
            className="btn btn-ok h-14 px-5"
            onClick={() => edit(blank())}
          >
            + Nueva promoción
          </button>
        ) : (
          <Link className="btn btn-ok h-14 px-5" href="/stock/nuevo">
            + Crear primer producto
          </Link>
        )}
      </div>
      <input
        type="search"
        className={field + " mt-5"}
        placeholder="Buscar por promoción o producto"
        aria-label="Buscar promociones"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div className="my-4 flex gap-2">
        {["Todas", "Activas", "Pausadas"].map((f) => (
          <button
            key={f}
            className={
              filter === f
                ? "rounded-lg bg-ink px-3 text-sm font-bold text-white"
                : button
            }
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
      </div>
      {warning}
      {!visible.length && (
        <p className="rounded-xl bg-paper-2 p-6 font-semibold">
          {offers.length
            ? "No hay coincidencias."
            : "Todavía no hay promociones. Elegí productos de Stock para armar la primera oferta."}
        </p>
      )}
      <div className="grid gap-4">
        {visible.map((p) => {
          const { list, net } = offerPrice(p, prices);
          const available = Math.min(
            ...p.parts.map((c) =>
              Math.floor((byId.get(c.productId)?.stock ?? 0) / c.quantity),
            ),
          );
          return (
            <article
              key={p.id}
              className="chunky flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4"
            >
              <div>
                <p className="text-xs font-black uppercase tracking-wider">
                  {p.active ? "🟢 Activa" : "Pausada"} · {labels[p.kind]}
                </p>
                <h2 className="text-xl font-black">{p.name}</h2>
                <p className="text-sm">{describe(p)}</p>
                <p className="mt-2 font-black text-ok">{caption(p)}</p>
                {list > net &&
                p.parts.every(
                  (c) =>
                    byId.get(c.productId)?.active &&
                    (["PRICE", "PERCENT"].includes(p.kind) ||
                      byId.get(c.productId)?.unit === "UNIT"),
                ) ? (
                  <p className="text-sm">
                    Normal {money(list / 100)} · Ahorro{" "}
                    {money((list - net) / 100)}{" "}
                    {p.kind === "COMBO"
                      ? " · " + Math.max(0, available) + " combos disponibles"
                      : ""}
                  </p>
                ) : (
                  <p className="text-danger">
                    Sin aplicar. Revisá productos y precios.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  disabled={pending}
                  className={button}
                  onClick={() => edit(p)}
                >
                  Editar
                </button>
                <button
                  disabled={pending}
                  className={button}
                  onClick={() => save({ ...p, active: !p.active })}
                >
                  {p.active ? "Pausar" : "Activar"}
                </button>
                <button
                  disabled={pending}
                  className={button}
                  onClick={() =>
                    edit({
                      ...p,
                      id: "",
                      name: p.name + " (copia)",
                      active: false,
                    })
                  }
                >
                  Duplicar
                </button>
                <button
                  disabled={pending}
                  className={button + " text-danger"}
                  onClick={() => setRemoving(p)}
                >
                  Quitar
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {removing ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quitar-promocion-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) setRemoving(null);
          }}
        >
          <div className="chunky w-full max-w-md rounded-2xl bg-white p-6">
            <h2 id="quitar-promocion-titulo" className="text-xl font-black">
              ¿Quitar {removing.name}?
            </h2>
            <p className="mt-2 font-semibold text-ink-2">
              Las ventas anteriores se conservan.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                autoFocus
                className="btn btn-ghost h-12 px-5 text-base"
                disabled={pending}
                onClick={() => setRemoving(null)}
              >
                Cancelar
              </button>
              <button
                className="btn btn-danger h-12 px-5 text-base"
                disabled={pending}
                onClick={() => {
                  const target = removing;
                  setRemoving(null);
                  save(target, true);
                }}
              >
                {pending ? "Quitando…" : "Quitar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
