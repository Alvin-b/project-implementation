import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/$section", params: { section: "dashboard" } });
  },
  head: () => ({
    meta: [
      { title: "ElimuTrack — CBC School Management" },
      { name: "description", content: "Marks, attendance, report cards, fees, schemes of work and KICD designs for CBC schools." },
      { property: "og:title", content: "ElimuTrack — CBC School Management" },
      { property: "og:description", content: "Marks, attendance, report cards, fees, schemes of work and KICD designs for CBC schools." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
