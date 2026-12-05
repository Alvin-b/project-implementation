# PP1/PP2 curriculum database audit

Audit date: 2026-12-05

Source checked: `kicd_regular_curriculum.db` supplied for ElimuTrack.

## Database coverage

The SQLite source is structurally healthy for Pre-Primary extraction:

- `grades` contains `PP1` and `PP2`, both with stage `Pre-Primary`.
- PP1 has one complete extracted curriculum document, 863 extracted items, 172 strands and 126 sub-strands.
- PP2 has one complete extracted curriculum document, 971 extracted items, 189 strands and 117 sub-strands.
- Both PP documents report all pages extracted and no PP-specific extraction errors.

## Exported design coverage

The web curriculum design export contains 99 PP records:

| Grade | Mathematical | Environmental | Creative | Religious | Language | Psychomotor |
|---|---:|---:|---:|---:|---:|---:|
| PP1 | 17 | 14 | 9 | 12 | 0 | 0 |
| PP2 | 20 | 17 | 10 | 0 | 0 | 0 |

The source uses `Pre-Primary 1` and `Pre-Primary 2` in the web export, while the application class names use `PP1` and `PP2`. The implementation now normalizes both forms.

## Gaps found

The database/export does **not** contain separately mapped records for Language Activities or Psychomotor & Creative Activities. It also has no exported PP2 religious-education designs. The existing extraction stores Creative Arts and, for PP1, Christian Religious Education under their own subject IDs. These gaps are preserved and surfaced rather than filled with invented curriculum content.

The application now exposes all five required PP activity areas in both web and mobile:

1. Language Activities
2. Mathematical Activities
3. Environmental Activities
4. Psychomotor & Creative Activities
5. Religious Education Activities

Where source curriculum exists, schemes use the extracted strand/sub-strand/outcome/experience records. Where the audited source has no records, the teacher can still use the activity area for manual scheme rows and the existing observation checklist; the scheme builder does not fabricate KICD content.

## Implemented alignment

- Main web stream selectors include PP1 and PP2.
- Main web curriculum mappings include the five PP activity areas.
- Main web grade normalization maps `PP1`/`PP2` and `Pre-Primary 1`/`Pre-Primary 2` consistently.
- Main web schemes, lesson plans and records of work use the normalized PP grade and subject mappings.
- Backend KICD queries and scheme repair accept PP aliases and activity-area aliases.
- Mobile schemes, lesson plans and records use the five PP activity-area options.
- Mobile includes the 99 audited PP curriculum design records from the web export, replacing reliance on the previous four sample rows.
- Existing PP1/PP2 observation checklist support remains available for observation-based assessment.
- Authenticated mobile login remains disabled as requested.
