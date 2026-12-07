# CBC/CBE feature status (repository review)

**Checked 6 December 2026 against the current source tree.** This is a code-presence/status document, not proof that features are deployed, connected to a production school database, compliant with every current KNEC cycle, or approved for a school pilot. “Present—partial” means a screen or API implementation exists but the complete record lifecycle, validation, reporting, security or operational evidence is not yet established.

## Present in source, but partial

- **Schemes of work:** the website and Android prototype have curriculum-linked selection/generation, scheduling and printing paths. Keep curriculum version/source traceability and print parity under regression testing; maintain distinct planned, taught and assessed states.
- **Teacher records:** lesson plans, records of work, timetable, observations, evidence and report comments appear in the Android prototype, but these non-scheme records are device-local and not synchronized to the website.
- **Attendance and marks:** website APIs and Android online workflows exist. The Android branch adds an encrypted local outbox with manual retry and application-level server read-back reconciliation: matching values clear submitted entries; missing or different values remain retryable, and clean values follow the server. This is not KNEC/official confirmation. No server idempotency token, concurrency control or conflict-resolution workflow is implemented. The website marks model still needs explicit year/term/task history before it can represent repeated competency evidence reliably.
- **CBC modules:** competencies/values, portfolio, SBA, CSL, pre-primary, Senior School, SNE/IEP, clubs, textbooks, health, discipline, feeding and capitation have website screens/API scaffolding. A generic JSON record store and basic forms do not equal a complete versioned, grade-specific workflow. SBA exports are not automatically an official KNEC submission.
- **Parent access:** public learner links and acknowledgment exist. The hardening branch reduces the bearer-link profile returned, but current storage only binds acknowledgment at term level, not to an immutable report/version or verified guardian identity.
- **Teacher grants:** the hardening branch separates health and discipline permissions from broad welfare access using `cbc_health` and `cbc_discipline`. Existing teachers who need those features require explicit grants. This source change has not been deployed or validated against production accounts.

## Not yet established or requiring owner-approved work

1. **Assessment model:** add distinct academic-year, term/report-period and assessment-task records; link every evidence item to a curriculum design/outcome and criteria/rubric version; preserve correction/moderation history; derive reports without overwriting past events.
2. **Evidence and portfolios:** support multiple evidence items with provenance, safe file validation/handling, feedback, review, physical-artifact references and a purpose-based retention process.
3. **Server integrity/security:** establish and test tenant- and learner-consistent database constraints, all-route cross-tenant/cross-stream authorization, least-privilege sensitive record access, and protected attachment/export behavior.
4. **Reports and transitions:** use current grade/pathway/cycle-specific templates and rules; distinguish local classroom assessment from KNEC SBA, KPSEA, KJSEA and Senior School assessment; do not label local score bands or exports as official results.
5. **Mobile sync:** add server-supported idempotency/concurrency and an explicit conflict-resolution workflow. Decide which local records should sync, device-loss/offboarding behavior and the school's record of authority. Add SDK-backed CI and complete real-device tests.
6. **Learner profile:** build a permission-aware longitudinal profile showing dated attendance, assessment evidence, feedback, next steps, reports and source/sync status; keep sensitive support/health sections separately permissioned.
7. **Privacy operations:** approve user-facing deletion/export/retention procedures, audit policy, incident handling, data processor terms and DPIAs where required.
8. **Curriculum governance:** maintain versioned, source-linked KICD designs by stage/grade/pathway and mark outdated or sample data explicitly.

## Readiness evidence still required

The code review did not inspect a live deployment, production data, active grants, current database constraints or operational policies. Web targeted unit tests and TypeScript checking pass in the current working branch. Android validation is blocked: the combined Gradle run completed `compileDebugKotlin` with deprecation warnings, but Android resource processing failed because the sandbox could not start AAPT2 (`/lib64/ld-linux-x86-64.so.2` is unavailable), so the Android unit tests and APK build did not complete. No production database migration, deployment, penetration test, school pilot or signing/release validation occurred.

## Repository change restrictions

`AGENTS.md` marks database schema/migrations, generated files, secrets and Lovable-managed configuration as Lovable-controlled. Do not edit `drizzle/` or `supabase/migrations/` directly. The assessment-history, referential-integrity and report-bound acknowledgment changes therefore remain pending an authorized Lovable schema change and non-production validation.
