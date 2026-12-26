INSERT INTO "party" (
  "party_id", "name", "time", "location", "description", "slug",
  "created_at", "updated_at", "deleted_at"
) VALUES (
  '550e8400-e29b-41d4-a716-446655440012',
  'New Year’s Eve',
  '2027-01-01T02:00:00Z'::timestamptz,
  'To be announced',
  'Come count down the last ten seconds of 2026 with me.',
  'new-years-eve-2026',
  CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL
)
ON CONFLICT ("party_id") DO NOTHING;
