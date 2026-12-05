import { createFileRoute } from "@tanstack/react-router";

// Every /api/* call from the school app goes to the ported ElimuTrack API,
// which checks the sign-in cookie and the school/class scope itself.
async function handle({ request }: { request: Request }) {
  const [{ serveApp }, { db }, { supabaseAdmin }] = await Promise.all([
    import("@/lib/elimu/worker.server.js"),
    import("@/lib/elimu/d1.server"),
    import("@/integrations/supabase/client.server"),
  ]);
  const url = new URL(request.url);
  const env = {
    DB: db,
    STORAGE: supabaseAdmin.storage.from("portfolio"),
    // Use the canonical incoming origin. Forwarded host headers are not an
    // authorization signal and must not expand the credentialed CORS allowlist.
    APP_ORIGIN: url.origin,
    EVOLUTION_BASE_URL: process.env["EVOLUTION_BASE_URL"],
    EVOLUTION_API_KEY: process.env["EVOLUTION_API_KEY"],
    EVOLUTION_INSTANCE: process.env["EVOLUTION_INSTANCE"],
  };
  return serveApp(request, env, null) as Promise<Response>;
}

export const Route = createFileRoute("/api/$")({
  server: {
    handlers: { GET: handle, POST: handle, PUT: handle, PATCH: handle, DELETE: handle, OPTIONS: handle },
  },
});
