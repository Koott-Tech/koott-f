'use client';

import BuilderPage from '@/components/admin/cms/builder/BuilderPage';
import { adminApi } from '@/lib/api/staff';
import { useDashBase } from '@/lib/dashBase';
import AssessmentBuilder from './AssessmentBuilder';

/**
 * An Assessment page's create and edit screen (story 16.3c):
 * /admin/assessments/create and /admin/assessments/edit/[id] render it, and
 * /marketing re-exports those pages. Admins, superadmins and Marketing, as
 * before; the list is the person's own dashboard's (useDashBase).
 *
 * Props: id, the page to edit (none for a new page).
 */

const ROLES = ['admin', 'superadmin', 'marketing'];
const API = {
  get: (id) => adminApi.getAssessment(id),
  create: (data) => adminApi.createAssessment(data),
  update: (id, data) => adminApi.updateAssessment(id, data),
};
const WORDS = {
  loading: 'Loading assessment...',
  createFailed: 'Failed to create assessment',
  createError: 'Error creating assessment',
  updateFailed: 'Failed to update assessment',
  updateError: 'Error updating assessment',
  fetchFailed: 'Failed to fetch assessment',
  fetchError: 'Error fetching assessment',
};

export default function AssessmentPage({ id }) {
  const listHref = `${useDashBase()}/assessments`;
  return (
    <BuilderPage id={id} roles={ROLES} listHref={listHref} api={API} words={WORDS}>
      {({ row, onSubmit, onCancel, loading }) => (
        <AssessmentBuilder assessmentId={id} initialData={row} onSubmit={onSubmit} onCancel={onCancel} loading={loading} backHref={listHref} />
      )}
    </BuilderPage>
  );
}
