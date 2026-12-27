import { hash, verify } from "@node-rs/argon2";
import { prisma } from "../../lib/prisma.js";
import { HttpError } from "../../lib/http-error.js";
import { isUniqueViolation } from "../../lib/validation.js";
import type { Plan, Role, Subscription, User } from "../../generated/prisma/client.js";
import type { LoginInput, RegisterInput } from "./auth.schemas.js";

// OWASP-recommended argon2id parameters (argon2id is the library default).
const HASH_OPTIONS = { memoryCost: 19456, timeCost: 2, parallelism: 1 };

/** Compared against when the email is unknown, so response time does not reveal which emails exist. */
let dummyHashPromise: Promise<string> | undefined;
function getDummyHash() {
  dummyHashPromise ??= hash("mindvault-dummy-password", HASH_OPTIONS);
  return dummyHashPromise;
}

export const hashPassword = (password: string) => hash(password, HASH_OPTIONS);
export const verifyPassword = (passwordHash: string, password: string) => verify(passwordHash, password);

export type AuthUser = {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  emailVerified: boolean;
  plan: Plan;
  role: Role;
  createdAt: Date;
};

export function toAuthUser(user: User & { subscription: Subscription | null }): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    emailVerified: user.emailVerifiedAt !== null,
    plan: user.subscription?.plan ?? "FREE",
    role: user.role,
    createdAt: user.createdAt,
  };
}

export async function registerUser(input: RegisterInput): Promise<AuthUser> {
  const existing = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existing) throw HttpError.conflict("An account with this email already exists");

  const passwordHash = await hashPassword(input.password);

  try {
    const user = await prisma.user.create({
      data: {
        email: input.email,
        name: input.name,
        passwordHash,
        subscription: { create: { plan: "FREE" } },
      },
      include: { subscription: true },
    });
    return toAuthUser(user);
  } catch (err) {
    // Two concurrent sign-ups with the same email.
    if (isUniqueViolation(err)) throw HttpError.conflict("An account with this email already exists");
    throw err;
  }
}

export async function authenticateUser(input: LoginInput): Promise<AuthUser> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: { subscription: true },
  });

  const valid = user
    ? await verify(user.passwordHash, input.password)
    : await verify(await getDummyHash(), input.password).then(() => false);

  if (!user || !valid) throw HttpError.unauthorized("Invalid email or password");
  // Only after the password matched, so this does not reveal which emails are disabled.
  if (user.disabledAt) throw HttpError.forbidden("This account has been disabled. Contact support.");
  return toAuthUser(user);
}
