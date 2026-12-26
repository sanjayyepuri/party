CREATE TABLE IF NOT EXISTS public.invited_emails (
  email text PRIMARY KEY CHECK (email <> '' AND email = lower(btrim(email))),
  created_at timestamptz NOT NULL DEFAULT now()
);
