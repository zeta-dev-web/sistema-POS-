"use client";

import { useEffect, useMemo, useState } from "react";

import { money } from "@/lib/format";
import { Receipt, type ReceiptData } from "./receipt";
export type { ReceiptData } from "./receipt";
import { fromCents, parseAmount, toCents } from "@/lib/money";
import type { ProductDTO, TenantDTO } from "@/lib/types";

import { applyKey, Button, cx, Keypad, Overlay, OverlayHeader } from "./ui";

/* ------------------------------------------------------------------ */
/* 1. Elegir forma de pago                                             */
/* ------------------------------------------------------------------ */

export function MethodSheet({
  total,
  onCash,
  onTransfer,
  onCancel,
}: {
  total: number;
  onCash: () => void;
  onTransfer: () => void;
  onCancel: () => void;
}) {
  return (
    <Overlay label="Elegir forma de pago">
      <OverlayHeader title="¿Cómo paga?" subtitle="Paso 1 de 2" onClose={onCancel} />
      <div className="flex flex-1 flex-col items-center justify-center gap-8 overflow-y-auto px-5 py-6">
        <div className="text-center">
          <p className="text-sm font-black tracking-[0.22em] text-ink-2 uppercase">Total a cobrar</p>
          <p className="tnum text-6xl font-black tracking-tight sm:text-7xl">{money(total)}</p>
        </div>

        <div className="grid w-full max-w-2xl gap-5">
          <Button variant="cash" onClick={onCash} className="h-24 text-3xl sm:h-28 sm:text-4xl">
            <span aria-hidden className="text-4xl">💵</span>
            EFECTIVO
          </Button>
          <Button variant="transfer" onClick={onTransfer} className="h-24 text-3xl sm:h-28 sm:text-4xl">
            <span aria-hidden className="text-4xl">🏦</span>
            TRANSFERENCIA
          </Button>
        </div>

        <p className="max-w-md text-center text-sm font-semibold text-ink-2">
          Si el cliente transfiere, pedile el comprobante antes de confirmar.
        </p>
      </div>
    </Overlay>
  );
}

/* ------------------------------------------------------------------ */
/* 2a. Efectivo: paga con / vuelto                                     */
/* ------------------------------------------------------------------ */

const BILL_STEPS = [5000, 10000, 20000, 50000].map((pesos) => pesos * 100);

export function CashSheet({
  total,
  onConfirm,
  onCancel,
}: {
  total: number;
  onConfirm: (received: number, change: number) => void;
  onCancel: () => void;
}) {
  const [received, setReceived] = useState("");
  const totalCents = toCents(total);
  const parsed = parseAmount(received);
  const receivedCents = parsed === null ? 0 : toCents(parsed);
  const changeCents = receivedCents - totalCents;
  const canConfirm = receivedCents >= totalCents && totalCents > 0;

  const suggestions = useMemo(() => {
    const values = new Set<number>([totalCents]);
    for (const step of BILL_STEPS) {
      const rounded = Math.ceil(totalCents / step) * step;
      if (rounded > totalCents) values.add(rounded);
    }
    return [...values].sort((a, b) => a - b).slice(0, 5);
  }, [totalCents]);

  // Teclado físico: números, coma (o punto), borrar, Enter y Escape.
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (/^\d$/.test(event.key)) {
        event.preventDefault();
        setReceived((current) => applyKey(current, event.key, 2, ","));
        return;
      }
      if (event.key === "." || event.key === ",") {
        event.preventDefault();
        setReceived((current) => applyKey(current, ".", 2, ","));
        return;
      }
      if (event.key === "Backspace") {
        event.preventDefault();
        setReceived((current) => applyKey(current, "back", 2, ","));
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        if (canConfirm) onConfirm(fromCents(receivedCents), fromCents(changeCents));
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
      }
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [canConfirm, changeCents, onCancel, onConfirm, receivedCents]);

  return (
    <Overlay label="Cobro en efectivo">
      <OverlayHeader title="Cobro en efectivo" subtitle="Paso 2 de 2" onClose={onCancel} />

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-5 lg:grid lg:grid-cols-[1fr_1.1fr] lg:gap-8 lg:px-8">
        <section className="flex flex-col gap-4">
          <div className="chunky rounded-2xl bg-white p-4">
            <p className="text-xs font-black tracking-[0.2em] text-ink-2 uppercase">Paga con</p>
            <p className={cx("tnum text-5xl font-black sm:text-6xl", received ? "" : "text-ink-2/40")}>
              {received ? money(fromCents(receivedCents)) : "$ —"}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {suggestions.map((cents) => (
              <button
                key={cents}
                type="button"
                onClick={() => setReceived(String(fromCents(cents)).replace(".", ","))}
                className="chunky rounded-xl bg-paper-2 px-4 py-2 text-lg font-extrabold tnum active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
              >
                {money(fromCents(cents))}
              </button>
            ))}
          </div>

          <Keypad value={received} onChange={setReceived} decimals={2} />
          <p className="text-center text-xs font-semibold text-ink-2">
            Podés usar el teclado: números, coma y Enter.
          </p>
        </section>

        <section className="flex flex-col justify-between gap-5">
          <div
            className={cx(
              "chunky flex flex-col items-center justify-center rounded-2xl p-5 text-center",
              changeCents >= 0 ? "bg-ok text-white" : "bg-white",
            )}
          >
            <p className="text-xs font-black tracking-[0.22em] uppercase opacity-80">
              {changeCents >= 0 ? "Vuelto" : "Falta"}
            </p>
            <p className="tnum text-6xl font-black sm:text-7xl">
              {money(Math.abs(fromCents(changeCents)))}
            </p>
            <p className="mt-1 text-sm font-semibold opacity-80">
              Total {money(total)}
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <Button
              variant="ok"
              disabled={!canConfirm}
              onClick={() => onConfirm(fromCents(receivedCents), fromCents(changeCents))}
              className="h-20 text-2xl sm:text-3xl"
            >
              COBRAR {money(total)}
            </Button>
            <Button variant="ghost" onClick={onCancel} className="h-14 text-lg">
              CANCELAR
            </Button>
          </div>
        </section>
      </div>
    </Overlay>
  );
}

/* ------------------------------------------------------------------ */
/* 2b. Transferencia: confirmación manual contra el comprobante        */
/* ------------------------------------------------------------------ */

export function TransferSheet({
  tenant,
  total,
  onConfirm,
  onCancel,
}: {
  tenant: TenantDTO;
  total: number;
  onConfirm: (transferRef: string | null) => void;
  onCancel: () => void;
}) {
  const [ref, setRef] = useState("");

  return (
    <Overlay label="Cobro por transferencia">
      <OverlayHeader title="Cobro por transferencia" subtitle="Paso 2 de 2" onClose={onCancel} />

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-5 lg:px-8">
        <div className="chunky rounded-2xl bg-transfer p-5 text-center text-white">
          <p className="text-xs font-black tracking-[0.24em] uppercase opacity-90">
            Monto exacto a esperar
          </p>
          <p className="tnum text-6xl font-black leading-none sm:text-7xl">{money(total)}</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="chunky rounded-2xl bg-white p-4">
            <p className="text-xs font-black tracking-[0.2em] text-ink-2 uppercase">Alias</p>
            <p className="truncate text-2xl font-black">{tenant.alias ?? "—"}</p>
          </div>

          <div className="chunky rounded-2xl bg-white p-4">
            <p className="text-xs font-black tracking-[0.2em] text-ink-2 uppercase">CVU</p>
            <p className="tnum text-lg font-black break-all sm:text-xl">{tenant.cvu ?? "—"}</p>
          </div>
        </div>

        {tenant.holderName ? (
          <p className="text-sm font-semibold text-ink-2">
            Titular: <span className="font-black text-ink">{tenant.holderName}</span>
          </p>
        ) : null}

        <label className="block">
          <span className="text-xs font-black tracking-[0.2em] text-ink-2 uppercase">
            N° de operación del comprobante (opcional)
          </span>
          <input
            value={ref}
            onChange={(event) => setRef(event.target.value.slice(0, 40))}
            inputMode="numeric"
            placeholder="Ej. 00451238"
            className="chunky mt-1 w-full rounded-xl bg-white px-4 py-3 text-xl font-bold tnum placeholder:font-normal placeholder:text-ink-2/50"
          />
        </label>

        <div className="mt-auto grid gap-3 pt-2 sm:grid-cols-2">
          <Button variant="ghost" onClick={onCancel} className="h-16 text-lg sm:order-1">
            CANCELAR
          </Button>
          <Button
            variant="ok"
            onClick={() => onConfirm(ref.trim() ? ref.trim() : null)}
            className="h-auto min-h-20 py-4 text-xl leading-tight sm:order-2 sm:text-2xl"
          >
            CONFIRMAR TRANSFERENCIA RECIBIDA
          </Button>
        </div>
      </div>
    </Overlay>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Comprobante                                                      */
/* ------------------------------------------------------------------ */

export function ReceiptSheet({
  receipt,
  tenantName,
  onClose,
}: {
  receipt: ReceiptData;
  tenantName: string;
  onClose: () => void;
}) {
  return (
    <Overlay label="Comprobante de venta">
      <div className="flex min-h-0 flex-1 flex-col items-center gap-5 overflow-y-auto px-4 py-6">
        <div
          className={cx(
            "pop-in chunky print-area mt-auto w-full max-w-lg shrink-0 rounded-2xl bg-white p-4 sm:p-6",
          )}
        >
          <Receipt receipt={receipt} tenantName={tenantName} />
        </div>

        <div className="no-print mb-auto flex w-full max-w-lg shrink-0 flex-col gap-3 sm:flex-row-reverse">
          <Button variant="ok" onClick={onClose} className="h-20 flex-1 text-2xl">
            NUEVA VENTA
          </Button>
          <Button variant="ghost" onClick={() => window.print()} className="h-16 px-6 text-base sm:h-20">
            IMPRIMIR
          </Button>
        </div>
      </div>
    </Overlay>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Peso para productos por kilo                                     */
/* ------------------------------------------------------------------ */

export function WeightDialog({
  product,
  onConfirm,
  onCancel,
}: {
  product: ProductDTO;
  onConfirm: (quantity: number) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState("");
  const parsed = parseAmount(value);
  const quantity = parsed ?? 0;
  const subtotal = Math.round(toCents(product.price) * quantity) / 100;
  const canConfirm = quantity > 0 && quantity <= 100;

  // Teclado físico: números, punto (o coma), borrar, Enter y Escape.
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (/^\d$/.test(event.key)) {
        event.preventDefault();
        setValue((current) => applyKey(current, event.key, 3));
        return;
      }
      if (event.key === "." || event.key === ",") {
        event.preventDefault();
        setValue((current) => applyKey(current, ".", 3));
        return;
      }
      if (event.key === "Backspace") {
        event.preventDefault();
        setValue((current) => applyKey(current, "back", 3));
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        if (canConfirm) onConfirm(quantity);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
      }
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [canConfirm, onCancel, onConfirm, quantity]);

  return (
    <Overlay label={`Pesar ${product.name}`}>
      <OverlayHeader title={product.name} subtitle="Producto por kilo" onClose={onCancel} />

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-5 lg:grid lg:grid-cols-2 lg:gap-8 lg:px-8">
        <section className="flex flex-col gap-4">
          <div className="chunky rounded-2xl bg-white p-4 text-center">
            <p className="text-xs font-black tracking-[0.2em] text-ink-2 uppercase">Peso en kilos</p>
            <p className={cx("tnum text-6xl font-black", value ? "" : "text-ink-2/40")}>
              {value ? `${value} kg` : "0 kg"}
            </p>
          </div>
          <Keypad value={value} onChange={setValue} decimals={3} separator="." />
          <p className="text-center text-xs font-semibold text-ink-2">
            Podés usar el teclado: números, punto y Enter.
          </p>
        </section>

        <section className="flex flex-col justify-between gap-4">
          <div className="chunky grid gap-2 rounded-2xl bg-paper-2 p-4">
            <div className="flex justify-between gap-4">
              <span className="font-semibold text-ink-2">Precio por kg</span>
              <span className="tnum font-black">{money(product.price)}</span>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-t-2 border-ink/15 pt-3">
              <span className="text-lg font-black">Subtotal</span>
              <span className="tnum text-4xl font-black">{money(subtotal)}</span>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <Button
              variant="ok"
              disabled={!canConfirm}
              onClick={() => onConfirm(quantity)}
              className="h-20 text-2xl"
            >
              AGREGAR {value ? `${value} kg` : ""}
            </Button>
            <Button variant="ghost" onClick={onCancel} className="h-14 text-lg">
              CANCELAR
            </Button>
          </div>
        </section>
      </div>
    </Overlay>
  );
}
