// Makes an existing account an admin (or removes it with --revoke).
// Usage: npm run admin:grant -- someone@example.com [--revoke]
import { prisma } from "../src/lib/prisma.js";

const args = process.argv.slice(2);
const email = args.find((a) => !a.startsWith("--"))?.toLowerCase();
const revoke = args.includes("--revoke");

if (!email) {
  console.error("Usage: npm run admin:grant -- <email> [--revoke]");
  process.exit(1);
}

const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true } });
if (!user) {
  console.error(`No account with email ${email}`);
  process.exit(1);
}
await prisma.user.update({ where: { id: user.id }, data: { role: revoke ? "USER" : "ADMIN" } });
console.log(`${user.name ?? email} is ${revoke ? "no longer an admin" : "now an admin"}.`);
await prisma.$disconnect();
