'use client';

// Staff and therapist dashboards (story 13.3): no Chat with us. The dashboard's own
// layout (sidebar, top bar) stays on screen.
import { StaffErrorScreen } from '@/components/errors/ErrorScreen';

export default function StaffError(props) {
  return <StaffErrorScreen {...props} />;
}
