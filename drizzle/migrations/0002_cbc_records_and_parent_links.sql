CREATE TABLE public.cbc_records (
  id text PRIMARY KEY,
  tenant_id text NOT NULL,
  module text NOT NULL,
  learner_id text NOT NULL DEFAULT '',
  stream text NOT NULL DEFAULT '',
  staff_id text NOT NULL DEFAULT '',
  author text NOT NULL DEFAULT '',
  title text NOT NULL DEFAULT '',
  day text NOT NULL DEFAULT '',
  term text NOT NULL DEFAULT '',
  data text NOT NULL DEFAULT '{}',
  created_at text NOT NULL DEFAULT to_char(now() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  updated_at text NOT NULL DEFAULT to_char(now() at time zone 'utc','YYYY-MM-DD HH24:MI:SS')
);
CREATE INDEX idx_cbc_records_tenant_module ON public.cbc_records (tenant_id, module, created_at);
CREATE INDEX idx_cbc_records_learner ON public.cbc_records (tenant_id, learner_id);
GRANT ALL ON public.cbc_records TO service_role;
ALTER TABLE public.cbc_records ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.parent_links (
  token_hash text PRIMARY KEY,
  tenant_id text NOT NULL,
  learner_id text NOT NULL,
  created_at text NOT NULL DEFAULT to_char(now() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  acknowledged_at text NOT NULL DEFAULT '',
  acknowledged_term text NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX idx_parent_links_learner ON public.parent_links (tenant_id, learner_id);
GRANT ALL ON public.parent_links TO service_role;
ALTER TABLE public.parent_links ENABLE ROW LEVEL SECURITY;