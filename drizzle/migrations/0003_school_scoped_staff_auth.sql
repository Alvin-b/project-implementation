-- Multi-school staff identity and owner-issued invitation codes.
-- Existing tenants receive a stable, non-sequential code derived from their ID;
-- new tenants receive a random code in worker.server.js.
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS school_code TEXT;
UPDATE public.tenants
   SET school_code = 'ET-' || upper(substr(md5(id), 1, 12))
 WHERE school_code IS NULL OR btrim(school_code) = '';
CREATE UNIQUE INDEX IF NOT EXISTS idx_tenants_school_code
  ON public.tenants (school_code);
ALTER TABLE public.tenants ALTER COLUMN school_code SET NOT NULL;

-- Staff usernames are unique inside a school, not globally.
DROP INDEX IF EXISTS public.idx_staff_username;
CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_tenant_username
  ON public.staff (tenant_id, username);

-- Only a SHA-256 hash of each random invitation token is stored. Invitation
-- details and grants are immutable after creation; redemption creates the
-- active staff row and grants in one statement. Pending usernames are reserved
-- within a school until redeemed or revoked.
CREATE TABLE IF NOT EXISTS public.staff_invites (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  name TEXT NOT NULL,
  username TEXT NOT NULL,
  classes_json TEXT NOT NULL,
  services_json TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  redeemed_at TEXT,
  revoked_at TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_invites_pending_username
  ON public.staff_invites (tenant_id, username)
  WHERE redeemed_at IS NULL AND revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_staff_invites_tenant_expiry
  ON public.staff_invites (tenant_id, expires_at);

ALTER TABLE public.staff_invites ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.staff_invites TO service_role;
