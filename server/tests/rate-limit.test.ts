import { describe, expect, it } from "vitest";
import { client, newUser } from "./helpers.js";

// Its own file: the limiter counts per IP, and every test client shares one.
describe("login rate limit", () => {
  it("blocks the 11th failed attempt within 15 minutes", async () => {
    const u = await newUser("ratelimit");
    const c = client();
    for (let i = 0; i < 10; i++) {
      expect((await c.post("/api/auth/login", { email: u.email, password: `Wrong-Password-${i}` })).status).toBe(401);
    }
    const blocked = await c.post("/api/auth/login", { email: u.email, password: "Wrong-Password-x" });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("TOO_MANY_REQUESTS");
  });
});
