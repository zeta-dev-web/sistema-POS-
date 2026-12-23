import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";

export const cookieName = process.env.NODE_ENV === "production" ? "__Host-pos" : "pos";
export const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function currentAdmin() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  const session = await prisma.loginSession.findFirst({
    where: {
      id: digest(token), expiresAt: { gt: new Date() },
      user: { active: true, role: "OWNER", tenantId: "tenant_almacen" },
    },
    select: {
      expiresAt: true,
      user: { select: { id: true, name: true, tenant: {
        select: { id: true, name: true, alias: true, cvu: true, holderName: true },
      } } },
    },
  });
  return session && { ...session.user, expiresAt: session.expiresAt.getTime() };
}

export async function requireAdmin() {
  const admin = await currentAdmin();
  if (!admin) redirect("/login");
  return admin;
}
