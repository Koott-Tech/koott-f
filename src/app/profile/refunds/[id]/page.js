'use client';

/**
 * /profile/refunds/[id] — Refund details on shared parts and the 12 Dec design
 * (story 3.9; Figma 8063:4596). The id is read with useParams.
 */

import { useParams } from 'next/navigation';
import { RefundDetails } from '@/components/features/account/Refunds';

export default function RefundDetailsPage() {
  const { id } = useParams();
  return <RefundDetails refundId={String(id || '')} />;
}
