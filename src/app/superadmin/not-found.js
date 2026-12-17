import StaffNotFound from '@/components/errors/StaffNotFound';

// Story 16.1, requirement 6: an unknown address in this portal (the [...rest]
// catch-all), or a notFound() from one of its pages, shows the staff not-found
// block inside the portal's shell, never the public 404 (src/app/not-found.jsx).
export const metadata = { title: 'Page Not Found - Koott' };

export default function PortalNotFound() {
  return <StaffNotFound />;
}
