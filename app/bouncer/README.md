# Bouncer - Party Invitation Frontend

A Next.js application for guest-facing party invitations with custom designs and seamless RSVP experiences.

## Overview

Bouncer is designed as a deployable frontend that creates bespoke invitation experiences for individual parties. Each deployment serves a single party with completely custom UI while sharing data providers for consistent functionality.

## Architecture

### Data Providers

- **PartyProvider**: Manages party data and code validation
- **GuestProvider**: Handles guest state and plus-one management
- **RSVPProvider**: Form data, validation, and submission logic

### Custom Components

Each party deployment implements completely custom React components that consume the shared data providers, enabling unlimited design freedom while maintaining consistent business logic.

## Development

### Prerequisites

- Node.js 20+
- Docker (for backend services)

### Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the development server:

   ```bash
   npm run dev
   ```

3. Visit `http://localhost:3000/invite` to see the invitation flow

### Testing the Flow

Add a test mailbox to the development database as described under Authentication.
Register with that email. Run `node --test tests/registration.mjs`
on Node 22.18+ to test the policy in memory without sending email.

## Project Structure

```
app/
├── invite/           # Main invitation flow
├── layout.tsx        # Root layout
└── page.tsx         # Home page (redirects to /invite)

lib/
└── providers/       # Data management layer
    ├── types.ts     # TypeScript interfaces
    ├── api-client.ts    # API communication
    ├── PartyProvider.tsx
    ├── GuestProvider.tsx
    ├── RSVPProvider.tsx
    └── index.ts     # Provider exports
```

## Deployment Strategy

Each party gets its own frontend deployment:

- `sunset-dinner.vercel.app` → Custom SunsetDinner component
- `garden-brunch.vercel.app` → Custom GardenBrunch component
- `house-warming.vercel.app` → Custom HouseWarming component

All deployments consume the same backend API but render with completely different custom designs.

## Environment Variables

- `NEXT_PUBLIC_API_URL`: Backend API URL (default: http://localhost:3000)
- `NEXT_PUBLIC_USE_REAL_API`: Set to 'true' to use real API instead of mocks
- `NEON_POSTGRES_URL`: PostgreSQL connection string for Better Auth (required)
- `NEXT_PUBLIC_APP_URL`: Base URL of the application (auto-detected from Vercel or defaults to localhost)
- `BETTER_AUTH_PASSKEY_RP_ID`: Relying Party ID for passkeys (optional, defaults to hostname from baseURL)
- `BETTER_AUTH_PASSKEY_RP_NAME`: Human-readable name for passkeys (optional, defaults to "Party Platform")
- `BETTER_AUTH_PASSKEY_ORIGIN`: Canonical origin for passkey authentication (optional, falls back to trustedOrigins or baseURL)
- `BETTER_AUTH_TRUSTED_ORIGINS`: Comma-separated list of trusted origins for CSRF protection (optional, defaults to baseURL only)
- `RESEND_API_KEY`: Resend API key for sending email OTP verification codes (optional for development, required for production)
- `RESEND_FROM_EMAIL`: Email address to send from (required when RESEND_API_KEY is set). Must be in the format `email@example.com` or `Name <email@example.com>`. The email domain must be verified in your Resend account.
- `PARTY_SITE_BASE_URL`: Public site URL used in party notification links sent by the guestbook CLI.
- `PARTY_TIMEZONE`: IANA timezone used to display event times in party notification emails (optional, defaults to `America/New_York`).

## Authentication

Apply `migrations/2026-12-26T16-30-00.invited-emails.sql` to each database
before deploying. New accounts require a verified email in `public.invited_emails`.
Add an invitation in the appropriate database and share `/auth/registration` separately.

```sql
INSERT INTO public.invited_emails (email)
VALUES (lower(btrim('guest@example.org'))) ON CONFLICT DO NOTHING;
```

Revoke an unused invitation with the following query.

```sql
DELETE FROM public.invited_emails WHERE email = lower(btrim('guest@example.org'));
```

Changes apply immediately, including to pending codes. An empty table closes
registration. Existing guests keep site-wide access even if their invitation
is removed. Keep real guest emails out of source control.

The application uses Better Auth with the following authentication methods:

- **Email OTP**: Users receive a verification code via email during registration and login
- **Passkeys**: After email verification, users can register a passkey for passwordless authentication

Email OTP codes are sent via Resend. If `RESEND_API_KEY` is not set, OTP codes will be logged to the console for development purposes.

## API Integration

The frontend communicates with the Rust gRPC backend service (pregame) for:

- Party lookup by invitation code
- Guest RSVP submission
- Returning guest verification

## Custom Invitation Development

To create a custom invitation for a new party:

1. Create a new invitation component that uses the data providers
2. Implement completely custom UI using any styling approach
3. Deploy as a separate frontend instance
4. All RSVPs flow to the same backend database

Example:

```jsx
function CustomPartyInvitation() {
  const { party } = useParty();
  const { submitRSVP } = useRSVP();

  return (
    <div className="your-custom-design">
      {/* Completely custom UI implementation */}
    </div>
  );
}
```

## Contributing

When adding new features:

1. Maintain the separation between data providers and UI components
2. Ensure changes work across all custom invitation implementations
3. Add appropriate TypeScript types for new data structures
4. Test with both mock and real API data
