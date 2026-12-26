import type { BetterAuthOptions } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";

function isInvited(email: string) {
  const address = email.trim().toLowerCase();
  return (
    address !== "" &&
    (process.env.INVITED_EMAILS ?? "")
      .split(",")
      .some((entry) => entry.trim().toLowerCase() === address)
  );
}

export const registrationPolicy = {
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (
        ctx.path !== "/email-otp/send-verification-otp" ||
        ctx.body?.type !== "sign-in"
      )
        return;
      const email = ctx.body.email;
      if (typeof email !== "string" || isInvited(email)) return;

      // Let returning guests sign in. Don't disclose list membership in the response.
      const user = await ctx.context.internalAdapter.findUserByEmail(
        email.trim().toLowerCase()
      );
      if (!user) return ctx.json({ success: true });
    }),
  },
  databaseHooks: {
    user: {
      create: {
        // Enforce at insertion too, including codes issued before a list change.
        async before(user) {
          if (!user.emailVerified || !isInvited(user.email)) {
            throw new APIError("FORBIDDEN", {
              message: "Registration requires an invitation.",
            });
          }
        },
      },
    },
  },
} satisfies BetterAuthOptions;
