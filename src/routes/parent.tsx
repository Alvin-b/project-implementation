import { createFileRoute } from '@tanstack/react-router';
import ParentPortal from '@/elimu/pages/ParentPortal';

export const Route = createFileRoute('/parent')({
  head: () => ({ meta: [
    { title: 'Parent Access · ElimuTrack' },
    { name: 'description', content: 'Private learner progress, homework and report acknowledgment with a school-issued ElimuTrack access code.' },
    { property: 'og:title', content: 'Parent Access · ElimuTrack' },
    { property: 'og:description', content: 'View your learner’s school progress securely with ElimuTrack.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: ParentPortal,
});