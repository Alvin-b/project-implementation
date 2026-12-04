<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## ElimuTrack (migrated from a Cloudflare Worker + D1 app)
- All `/api/*` calls go to `src/routes/api/$.ts`, which runs the ported worker `src/lib/elimu/worker.server.js` (kept `@ts-nocheck` JS to stay close to the original). Why: faithful port of ~4k lines of API logic.
- `env.DB` is a D1-compatible shim (`src/lib/elimu/d1.server.ts`) that translates SQLite SQL (`sql-translate.ts`) and runs it via the service-role-only `public.elimu_exec` function. Why: keeps original queries; tables are RLS-locked with no client access.
- Auth stays app-owned (admin email/password, teacher school-issued usernames, hashed cookie sessions in Cloud tables). Why: teachers have no email addresses. Cookies are `SameSite=None; Secure; Partitioned` so the preview iframe keeps the session.
- Schema changes go in migrations; the worker's runtime CREATE/ALTER statements are no-ops in the shim.
- Screens live in `src/elimu` (`@ts-nocheck`, original slate/indigo look); each nav section is a real URL via `src/routes/$section.tsx` (ssr: false).
