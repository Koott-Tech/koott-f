'use client';

// Client account (story 13.3): the same Error state as the public site.
import { SiteErrorScreen } from '@/components/errors/ErrorScreen';

export default function AccountError(props) {
  return <SiteErrorScreen {...props} />;
}
