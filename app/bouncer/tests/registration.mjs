import assert from "node:assert/strict";
import test from "node:test";
import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins";
import { memoryAdapter } from "better-auth/adapters/memory";
import { registrationPolicy } from "../lib/registration-policy.ts";

test("registration requires an invitation, returning guests do not", async (t) => {
  const original = process.env.INVITED_EMAILS;
  t.after(() => {
    if (original === undefined) delete process.env.INVITED_EMAILS;
    else process.env.INVITED_EMAILS = original;
  });
  const db = { user: [], account: [], session: [], verification: [] };
  const messages = [];
  const auth = betterAuth({
    ...registrationPolicy,
    baseURL: "http://localhost:3000",
    secret: "only-for-this-isolated-memory-adapter-test",
    database: memoryAdapter(db),
    plugins: [
      emailOTP({
        async sendVerificationOTP(data) {
          messages.push(data);
        },
      }),
    ],
  });
  const request = (email) =>
    auth.api.sendVerificationOTP({ body: { email, type: "sign-in" } });
  const verify = () => {
    const { email, otp } = messages.at(-1);
    return auth.api.signInEmailOTP({ body: { email, otp } });
  };

  const guest = "guest@example.org";
  delete process.env.INVITED_EMAILS;
  assert.deepEqual(await request(guest), { success: true });
  process.env.INVITED_EMAILS = "other@example.org, Guest@Example.org ";
  await request("guest@example.org.invalid");
  assert.equal(messages.length, 0);
  assert.equal(db.verification.length, 0);

  await request(guest);
  assert.equal(messages.length, 1);
  process.env.INVITED_EMAILS = "";
  await assert.rejects(verify(), { status: "FORBIDDEN" });
  assert.equal(db.user.length, 0);
  assert.equal(db.session.length, 0);

  process.env.INVITED_EMAILS = "other@example.org, Guest@Example.org ";
  await request(guest);
  assert.equal((await verify()).user.email, guest);
  delete process.env.INVITED_EMAILS;
  await request(guest);
  assert.equal(messages.length, 3);
  assert.equal((await verify()).user.email, guest);
  assert.equal(db.user.length, 1);
});
