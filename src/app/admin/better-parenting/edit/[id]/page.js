'use client';

import { use } from 'react';
import BetterParentingPage from '@/components/admin/betterParenting/builder/BetterParentingPage';

// Edit a Better Parenting page (story 16.3c): the builder lives in
// src/components/admin/betterParenting/builder/.
export default function EditBetterParentingPage(props) {
  const params = use(props.params);
  return <BetterParentingPage id={params?.id} />;
}
