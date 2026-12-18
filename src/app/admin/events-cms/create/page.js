'use client';

import NewEventPage from '@/components/admin/eventPages/editor/NewEventPage';

// A new event page (story 16.3d): the form lives in
// src/components/admin/eventPages/editor/, beside the event pages list.
// /marketing/events-cms/create re-exports this page.
export default function CreateEventPageCmsPage() {
  return <NewEventPage />;
}
