# ElimuTrack

ElimuTrack is a Kenyan CBC-aware school management prototype built with React, TanStack Start, and Supabase. The Android teacher prototype is maintained separately in [`../cbc-moble-app`](../cbc-moble-app). This repository is connected to Lovable; see `AGENTS.md` before changing Lovable-managed resources.

## Requirements

- Bun (the repository is locked with `bun.lock`)
- A configured Supabase project for server-backed API use
- Node.js 22 or later is recommended for the current Vite/Nitro toolchain

## Local development

```sh
bun install --frozen-lockfile
cp .env.example .env.local
# Fill in local environment values using your secret manager or Supabase project settings.
bun run dev
```

Useful checks:

```sh
bun run test
bun run typecheck
bun run lint
bun run build
```

The server requires `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The service-role key is server-only: never place it in a `VITE_` variable, browser code, or a public client bundle. Browser-side Supabase configuration uses `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`; the publishable key is designed for client use, but still should be configured through the project’s normal environment/secret process. Optional integrations use the `EVOLUTION_*` and `LOVABLE_CRON_SECRET*` variables listed in `.env.example`.

## Database setup and deployment

The application uses hand-authored SQL migrations under `drizzle/migrations/`; `drizzle/schema.ts` is intentionally blank/generated in this Lovable-connected repository and is **not** a reliable schema source for generating migrations. Apply and verify database migrations through the configured Lovable/Supabase workflow before deploying an API version that depends on them. Do not edit or replay migrations casually against a production database. Keep a backup, review the generated SQL, and confirm the migration result in a non-production project first. This repository currently does not provide an automated migration or rollback command.

The API uses privileged server-side database access and performs tenant/role authorization in application code. Do not expose the `elimu_exec` RPC or service-role credentials to clients. Curriculum imports require a signed-in school administrator; there is no client-side import secret.

## Teacher mobile prototype

The separate Android teacher prototype supports authenticated sessions against a school website and uses the website API for curriculum schemes, learner roster, attendance and marks. Attendance/marks have an encrypted on-device outbox with manual retry, but no server idempotency, conflict workflow or independent read-back reconciliation; other teacher records remain local-only. This is not production certification or full web/mobile synchronization. Check the mobile repository’s `README.md`, `app/src/main/java/com/example/data/ElimuBackendClient.kt`, and `ElimuRepository.kt` for the current sync contract and limits.
