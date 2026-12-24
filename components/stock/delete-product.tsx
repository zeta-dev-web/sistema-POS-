"use client";

import { useEffect, useState, useTransition } from "react";

import { deleteProduct } from "@/app/actions/stock";

export function DeleteProductButton({
  productId,
  name,
}: {
  productId: string;
  name: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function confirmDelete() {
    const data = new FormData();
    data.set("productId", productId);
    start(() => {
      void deleteProduct(data);
    });
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-danger h-12 px-5 text-sm"
        disabled={pending}
        onClick={() => setOpen(true)}
      >
        ELIMINAR PRODUCTO
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="eliminar-producto-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div className="chunky w-full max-w-md rounded-2xl bg-white p-6 font-bold">
            <h2 id="eliminar-producto-titulo" className="text-xl font-black">
              ¿Eliminar {name}?
            </h2>
            <p className="mt-2 font-semibold text-ink-2">
              Deja de aparecer en stock, caja y promociones, y se libera su
              código de barras. Las ventas anteriores se conservan. Si más
              adelante lo necesitás, cargalo de nuevo como producto nuevo.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                autoFocus
                type="button"
                className="btn btn-ghost h-12 px-5 text-base"
                disabled={pending}
                onClick={() => setOpen(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger h-12 px-5 text-base"
                disabled={pending}
                onClick={confirmDelete}
              >
                {pending ? "Eliminando…" : "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
