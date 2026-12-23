import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { cookieName, digest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const derive = promisify(scrypt);
const attempts = new Map<string, { count: number; until: number }>();

function go(location: string) {
  return new Response(null, { status: 303, headers: { Location: location, "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const headers = request.headers;
  const protocol = process.env.NODE_ENV === "production" ? "https" : new URL(request.url).protocol.slice(0, -1);
  if (headers.get("origin") !== protocol + "://" + headers.get("host")) {
    return new Response(null, { status: 403 });
  }
  const form = await request.formData();
  const jar = await cookies();
  const old = jar.get(cookieName)?.value;
  if (form.get("action") === "logout") {
    if (old) await prisma.loginSession.deleteMany({ where: { id: digest(old) } });
    jar.delete(cookieName);
    return go("/login");
  }

  const now = Date.now();
  for (const [key, value] of attempts) if (value.until <= now) attempts.delete(key);
  const ip = headers.get("x-forwarded-for") ?? "local";
  const bucket = attempts.get(ip) ?? { count: 0, until: now + 60_000 };
  attempts.set(ip, bucket);
  if (++bucket.count > 8) return go("/login?error=limite");

  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const password = form.get("password");
  const fail = () => go("/login?error=datos");
  if (typeof password !== "string" || !password || password.length > 256) return fail();
  const user = await prisma.user.findFirst({
    where: { tenantId: "tenant_almacen", email: "administrador@almacen.local", active: true, role: "OWNER" },
    select: { id: true, passwordHash: true, email: true },
  });
  if (!user?.passwordHash) return fail();
  const [scheme, salt, hash] = user.passwordHash.split("$");
  if (scheme !== "scrypt" || !salt || !hash || hash.length !== 128) return fail();
  const key = await derive(password, salt, 64) as Buffer;
  if (!timingSafeEqual(key, Buffer.from(hash, "hex")) ||
      !["administrador", user.email].includes(username)) return fail();

  attempts.delete(ip);
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 12 * 3600_000);
  await prisma.$transaction([
    prisma.loginSession.deleteMany({ where: { OR: [
      { expiresAt: { lte: new Date() } }, ...(old ? [{ id: digest(old) }] : []),
    ] } }),
    prisma.loginSession.create({ data: { id: digest(token), userId: user.id, expiresAt: expires } }),
  ]);
  jar.set(cookieName, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires,
  });
  return go("/");
}
