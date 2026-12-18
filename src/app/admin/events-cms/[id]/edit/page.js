'use client';

import { use } from 'react';
import EventPageEditor from '@/components/admin/eventPages/editor/EventPageEditor';

// Edit an event page (story 16.3d): the builder lives in
// src/components/admin/eventPages/editor/, beside the event pages list.
// /marketing/events-cms/[id]/edit re-exports this page.
export default function EditEventPageCmsPage(props) {
  const params = use(props.params);
  return <EventPageEditor id={params?.id} />;
}
