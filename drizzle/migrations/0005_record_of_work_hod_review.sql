ALTER TABLE public.record_of_work
  ADD COLUMN review_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN reviewed_by text NOT NULL DEFAULT '',
  ADD COLUMN reviewed_at text NOT NULL DEFAULT '',
  ADD COLUMN review_comment text NOT NULL DEFAULT '';
CREATE INDEX idx_row_review ON public.record_of_work (tenant_id, review_status);