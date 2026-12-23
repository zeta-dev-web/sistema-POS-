import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/auth";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await currentAdmin()) redirect("/");
  const { error } = await searchParams;
  const field = "mt-2 h-14 w-full rounded-xl border-2 border-ink bg-white px-4 font-medium focus:outline-3 focus:outline-offset-2 focus:outline-ok";
  return (
    <main className="relative z-10 grid min-h-dvh place-items-center px-5 py-10">
      <section className="chunky w-full max-w-sm rounded-2xl bg-white p-6 sm:p-8">
        <div className="flex items-center justify-between border-b-2 border-dashed border-ink/25 pb-5">
          <span className="text-xl font-black tracking-tight">ALMACEN</span>
          <span aria-hidden className="h-8 w-20" style={{background: "repeating-linear-gradient(90deg,#17130d 0 2px,transparent 2px 5px,#17130d 5px 9px,transparent 9px 11px,#17130d 11px 12px,transparent 12px 15px)"}} />
        </div>
        <h1 className="my-6 text-3xl font-black tracking-tight">Iniciar sesión</h1>
        <form action="/sesion" method="post" className="grid gap-5">
          <label className="font-bold">Usuario
            <input className={field} name="username" autoComplete="username" autoCapitalize="none" required />
          </label>
          <label className="font-bold">Contraseña
            <input className={field} type="password" name="password" autoComplete="current-password" required maxLength={256} />
          </label>
          {error && <p role="alert" className="font-semibold text-danger">{error === "limite"
            ? "Demasiados intentos. Esperá un minuto y volvé a intentar."
            : "Usuario o contraseña incorrectos."}</p>}
          <button className="btn btn-dark h-14 text-lg font-black">Ingresar a la caja</button>
        </form>
      </section>
    </main>
  );
}
