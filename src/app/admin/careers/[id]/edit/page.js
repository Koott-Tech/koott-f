'use client';

import { use } from 'react';
import CareerEditor from '@/components/admin/careers/CareerEditor';

// Edit a job posting (story 16.3a): the editor lives in
// src/components/admin/careers/CareerEditor.jsx, beside the careers list.
// /hr/careers/[id]/edit re-exports this page.
export default function EditCareerPage(props) {
  const params = use(props.params);
  return <CareerEditor id={params?.id} />;
}
