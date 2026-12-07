CREATE TABLE public.mobile_api_keys (
  id text PRIMARY KEY,
  tenant_id text NOT NULL,
  name text NOT NULL,
  key_prefix text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  created_at text NOT NULL DEFAULT to_char(now() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  last_used_at text NOT NULL DEFAULT '',
  revoked_at text NOT NULL DEFAULT ''
);
CREATE INDEX idx_mobile_api_keys_tenant ON public.mobile_api_keys (tenant_id, created_at);
GRANT ALL ON public.mobile_api_keys TO service_role;
ALTER TABLE public.mobile_api_keys ENABLE ROW LEVEL SECURITY;