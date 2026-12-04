CREATE TABLE IF NOT EXISTS public.rubric_seed_state (key TEXT PRIMARY KEY, value TEXT NOT NULL);
GRANT ALL ON public.rubric_seed_state TO service_role;
ALTER TABLE public.rubric_seed_state ENABLE ROW LEVEL SECURITY;
INSERT INTO public.rubric_seed_state (key, value) VALUES ('seed_version', '2026-11-27.1') ON CONFLICT (key) DO UPDATE SET value = excluded.value;
SELECT setval(pg_get_serial_sequence('public.rubric_indicators','id'), coalesce((SELECT max(id) FROM public.rubric_indicators), 0) + 1, false);
SELECT setval(pg_get_serial_sequence('public.kicd_curriculum_items','item_id'), coalesce((SELECT max(item_id) FROM public.kicd_curriculum_items), 0) + 1, false);
SELECT setval(pg_get_serial_sequence('public.kicd_curriculum_grades','grade_id'), coalesce((SELECT max(grade_id) FROM public.kicd_curriculum_grades), 0) + 1, false);
SELECT setval(pg_get_serial_sequence('public.kicd_curriculum_subjects','subject_id'), coalesce((SELECT max(subject_id) FROM public.kicd_curriculum_subjects), 0) + 1, false);
SELECT setval(pg_get_serial_sequence('public.sources','source_id'), coalesce((SELECT max(source_id) FROM public.sources), 0) + 1, false);