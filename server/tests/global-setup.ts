import { rm } from "node:fs/promises";

/** Removes test users and files before the run (leftovers from a crash) and after it. */
async function cleanup() {
  process.env.NODE_ENV = "test";
  const { prisma } = await import("../src/lib/prisma.js");
  await prisma.user.deleteMany({ where: { email: { endsWith: "@test.mindvault.local" } } });
  await prisma.$disconnect();
  await rm(".test-storage", { recursive: true, force: true });
}

export async function setup() {
  await cleanup();
}

export async function teardown() {
  await cleanup();
}
