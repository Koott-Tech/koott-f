'use client';

import CareerEditor from '@/components/admin/careers/CareerEditor';

// A new job posting (story 16.3a): the editor lives in
// src/components/admin/careers/CareerEditor.jsx, beside the careers list.
// /hr/careers/new re-exports this page.
export default function NewCareerPage() {
  return <CareerEditor />;
}
