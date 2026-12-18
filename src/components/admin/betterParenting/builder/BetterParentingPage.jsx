'use client';

import BuilderPage from '@/components/admin/cms/builder/BuilderPage';
import { adminApi } from '@/lib/api/staff';
import BetterParentingBuilder from './BetterParentingBuilder';

/**
 * A Better Parenting page's create and edit screen (story 16.3c):
 * /admin/better-parenting/create and /admin/better-parenting/edit/[id]
 * render it. Admins (and superadmins) only, as before; the list is
 * /admin/better-parenting.
 *
 * Props: id, the page to edit (none for a new page).
 */

const LIST = '/admin/better-parenting';
const ROLES = ['admin', 'superadmin'];
const API = {
  get: (id) => adminApi.getBetterParentingPage(id),
  create: (data) => adminApi.createBetterParentingPage(data),
  update: (id, data) => adminApi.updateBetterParentingPage(id, data),
};
const WORDS = {
  loading: 'Loading page...',
  createFailed: 'Failed to create page',
  createError: 'Error creating page',
  updateFailed: 'Failed to update page',
  updateError: 'Error updating page',
  fetchFailed: 'Failed to fetch page',
  fetchError: 'Error fetching page',
};

export default function BetterParentingPage({ id }) {
  return (
    <BuilderPage id={id} roles={ROLES} listHref={LIST} api={API} words={WORDS}>
      {({ row, onSubmit, onCancel, loading }) => (
        <BetterParentingBuilder pageId={id} initialData={row} onSubmit={onSubmit} onCancel={onCancel} loading={loading} backHref={LIST} />
      )}
    </BuilderPage>
  );
}
