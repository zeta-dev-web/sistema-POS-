import { money } from "@/lib/format";
import { TZ } from "@/lib/dates";
import { formatQuantity } from "@/lib/money";
import type { ProductDTO } from "@/lib/types";

export type ReceiptData = {
  items: {
    key: string;
    name: string;
    quantity: number;
    unit: ProductDTO["unit"];
    total: number;
    promo: boolean;
  }[];
  number: number | null;
  total: number;
  method: "CASH" | "TRANSFER" | "MP_QR" | "CARD";
  cashReceived: number | null;
  changeGiven: number | null;
  paidAt: string;
  transferRef: string | null;
  queued: boolean;
};

export function Receipt({ receipt, tenantName }: { receipt: ReceiptData; tenantName: string }) {
  const methodLabel = { CASH: "EFECTIVO", TRANSFER: "TRANSFERENCIA", MP_QR: "QR", CARD: "TARJETA" }[receipt.method];
  const time = new Intl.DateTimeFormat("es-AR", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(receipt.paidAt));

  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-black">{tenantName}</h2>
        <span className="tnum shrink-0 text-sm font-bold text-ink-2">
          {receipt.number === null ? "Ticket pendiente" : `Ticket #${String(receipt.number).padStart(4, "0")}`}
        </span>
      </div>
      {receipt.queued && (
        <p className="no-print mt-2 text-sm font-bold text-cash">
          Venta guardada. Se sincronizará al recuperar la conexión.
        </p>
      )}

      <ul className="my-4 divide-y divide-ink/15 border-y-2 border-dashed border-ink/30">
        {receipt.items.map(item => (
          <li key={item.key} className="flex break-inside-avoid items-baseline justify-between gap-3 py-3">
            <span className="min-w-0 break-words font-bold">
              {formatQuantity(item.quantity)}{item.unit === "KG" ? " kg de " : " × "}
              {item.promo && <span className="text-ok">Promo </span>}
              {item.name}
            </span>
            <span className="tnum shrink-0 font-black">{money(item.total)}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-baseline justify-between gap-2 font-black">
        <span>Total pagado</span>
        <span className="tnum ml-auto text-2xl sm:text-3xl">{money(receipt.total)}</span>
      </div>

      <dl className="mt-4 grid gap-2 text-base">
        <div className="flex justify-between gap-4 border-t border-ink/15 pt-2">
          <dt className="font-semibold text-ink-2">Forma de pago</dt>
          <dd className="font-black">{methodLabel}</dd>
        </div>
        {receipt.method === "CASH" && receipt.cashReceived !== null ? (
          <>
            <div className="flex justify-between gap-4 border-t border-ink/15 pt-2">
              <dt className="font-semibold text-ink-2">Paga con</dt>
              <dd className="tnum font-black">{money(receipt.cashReceived)}</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-ink/15 pt-2">
              <dt className="font-semibold text-ink-2">Vuelto</dt>
              <dd className="tnum font-black">{money(receipt.changeGiven ?? 0)}</dd>
            </div>
          </>
        ) : null}
        {receipt.method === "TRANSFER" ? (
          <div className="flex justify-between gap-4 border-t border-ink/15 pt-2">
            <dt className="font-semibold text-ink-2">Comprobante</dt>
            <dd className="font-black">{receipt.transferRef ?? "Confirmado a mano"}</dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-4 border-t border-ink/15 pt-2">
          <dt className="font-semibold text-ink-2">Fecha</dt>
          <dd className="font-black">{time}</dd>
        </div>
      </dl>

      {receipt.method === "TRANSFER" && !receipt.queued ? (
        <p className="no-print mt-4 rounded-lg bg-paper-2 p-2 text-xs font-semibold text-ink-2">
          Queda en revisión para el cruce nocturno con el extracto de Mercado Pago.
        </p>
      ) : null}
    </>
  );
}
