import { randomBytes, scryptSync } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../app/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("Falta DATABASE_URL para el seed.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString,
    enableChannelBinding: true,
  }),
});

const TENANT_ID = "tenant_almacen";

const users = [
  {
    email: "administrador@almacen.local",
    name: "Administrador",
    role: "OWNER" as const,
  },
];

async function main() {
  const password = process.env.POS_ADMIN_PASSWORD;
  if (password && password.length < 12) throw new Error("Usá al menos 12 caracteres.");
  const salt = randomBytes(16).toString("hex");
  const passwordHash = password ? ["scrypt", salt, scryptSync(password, salt, 64).toString("hex")].join("$") : null;
  const tenant = await prisma.tenant.upsert({
    where: { id: TENANT_ID },
    update: { name: "ALMACEN" },
    create: {
      id: TENANT_ID,
      name: "ALMACEN",
    },
  });

  for (const user of users) {
    const admin = await prisma.user.upsert({
      where: { tenantId_email: { tenantId: tenant.id, email: user.email } },
      update: {},
      create: {
        tenantId: tenant.id,
        passwordHash,
        ...user,
      },
    });
    if (!admin.passwordHash && passwordHash) {
      await prisma.user.update({ where: { id: admin.id }, data: { passwordHash } });
    }
  }

  console.log(`Seed listo: ${tenant.name}, administrador sin productos.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
