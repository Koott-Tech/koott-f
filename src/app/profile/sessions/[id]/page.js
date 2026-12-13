'use client';

/**
 * /profile/sessions/[id] — one session: Session details on shared parts and the 12 Dec
 * design (features/account/SessionDetails, story 3.7). My sessions links here from
 * each card's View Details.
 *
 * Route params are read with useParams (a client page), not React's use().
 */

import { useParams } from 'next/navigation';
import { SessionDetails } from '@/components/features/account';

export default function SessionDetailsPage() {
  const { id } = useParams();
  return <SessionDetails sessionId={String(id || '')} />;
}
