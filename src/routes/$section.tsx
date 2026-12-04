import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import App from "@/elimu/App";

export const Route = createFileRoute("/$section")({
  // The school app reads browser state (session cookie, print, window) on first render.
  ssr: false,
  head: ({ params }) => {
    const title = `${params.section.charAt(0).toUpperCase()}${params.section.slice(1)} · ElimuTrack`;
    const description = "ElimuTrack CBC school management: marks, attendance, report cards, fees and schemes of work.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: SectionPage,
});

function SectionPage() {
  const { section } = Route.useParams();
  const navigate = useNavigate();
  const onNavigate = useCallback(
    (next: string) => void navigate({ to: "/$section", params: { section: next } }),
    [navigate],
  );
  return <App section={section} onNavigate={onNavigate} />;
}
