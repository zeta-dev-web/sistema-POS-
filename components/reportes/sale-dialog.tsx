"use client";

import { useId, useRef, useState, type ReactNode } from "react";

import { createPortal } from "react-dom";
import { Receipt, type ReceiptData } from "@/components/pos/receipt";

type Props = {
  tenantName: string;
  receipt: ReceiptData;
  ticket: string;
  date: string;
  summary: string;
  total: string;
  children: ReactNode;
};

export function SaleDialog({ tenantName, receipt, ticket, date, summary, total, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => { dialog.current?.showModal(); setOpen(true); }}
        className="flex w-full items-center gap-2 px-3 py-4 text-left hover:bg-paper focus-visible:outline-2 focus-visible:-outline-offset-4 active:bg-paper-2 sm:px-4"
      >
        <span className="min-w-0 flex-1 text-sm font-black">
          {ticket} <span className="font-semibold text-ink-2">· {date}</span>
          <span className="block text-xs font-semibold text-ink-2">{summary}</span>
        </span>
        <span className="tnum text-base font-black sm:text-lg">{total}</span>
        <span className="text-xl font-bold" aria-hidden>›</span>
      </button>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        aria-labelledby={title}
        onClick={event => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
        className="fixed inset-0 mx-auto mt-auto mb-0 w-full max-w-lg max-h-[92dvh] overflow-hidden rounded-t-3xl border-2 border-ink bg-white text-ink backdrop:bg-black/50 sm:my-auto sm:rounded-3xl"
      >
        <div className="flex max-h-[90dvh] flex-col">
          <header className="flex shrink-0 items-center justify-between gap-3 border-b-2 border-ink bg-paper p-4">
            <div>
              <h2 id={title} className="text-xl font-black">Venta {ticket}</h2>
              <p className="text-sm font-semibold text-ink-2">{date}</p>
            </div>
            <button type="button" aria-label="Cerrar detalle" onClick={() => dialog.current?.close()}
              className="size-11 shrink-0 rounded-xl border-2 border-ink bg-white text-xl font-black">×</button>
          </header>
          <ul className="min-h-0 divide-y divide-ink/15 overflow-y-auto overscroll-contain px-4">
            {children}
          </ul>
          <footer className="shrink-0 border-t-2 border-ink bg-paper p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex flex-wrap items-center justify-between gap-2 font-black">
              Total pagado <span className="tnum text-2xl">{total}</span>
            </div>
            <p className="text-sm font-semibold text-ink-2">{summary}</p>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn btn-dark mt-3 min-h-12 w-full px-4 py-3 text-base"
            >
              Reimprimir ticket
            </button>
          </footer>
        </div>
      </dialog>
      {open && createPortal(
        <div className="print-area sale-reprint hidden">
          <Receipt tenantName={tenantName} receipt={receipt} />
        </div>,
        document.body,
      )}
    </>
  );
}
