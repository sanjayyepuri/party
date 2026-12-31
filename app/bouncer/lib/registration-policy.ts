import type { BetterAuthOptions } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";

export function registrationPolicy(
  lookup: (email: string) => Promise<boolean>
) {
  function isInvited(email: string) {
    return lookup(email.trim().toLowerCase());
  }

  return {
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (
          ctx.path !== "/email-otp/send-verification-otp" ||
          ctx.body?.type !== "sign-in"
        )
          return;
        const email = ctx.body.email;
        if (typeof email !== "string") return;

        // Let returning guests sign in. Don't disclose list membership in the response.
        const user = await ctx.context.internalAdapter.findUserByEmail(
          email.trim().toLowerCase()
        );
        if (!user && !(await isInvited(email)))
          return ctx.json({ success: true });
      }),
    },
    databaseHooks: {
      user: {
        create: {
          // Enforce at insertion too, including codes issued before a list change.
          async before(user) {
            if (!user.emailVerified || !(await isInvited(user.email))) {
              throw new APIError("FORBIDDEN", {
                message: "Registration requires an invitation.",
              });
            }
          },
        },
      },
    },
  } satisfies BetterAuthOptions;
}
