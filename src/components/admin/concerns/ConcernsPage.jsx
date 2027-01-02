'use client';

import { useMemo, useState } from 'react';
import { RiAddLine, RiRefreshLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Checkbox } from '@/components/board/base/checkbox/checkbox';
import { Chip } from '@/components/board/base/badges/chip';
import { Input } from '@/components/board/base/input/input';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { toast } from '@/components/board/base/toast/toast';
import { AdminTable, FormDrawer, staticList, textColumn, useCachedLoad } from '@/components/admin/kit';
import { KitPage } from '@/components/admin/kit/pageUi';
import { adminApi } from '@/lib/api/staff';
import { CONCERNS_CACHE, LABEL_MAX, bodyOf, clearConcernsCache, errorsOf, fetchConcerns, valuesOf } from './concernsData';

const COLUMNS = [
  textColumn('label', 'Concern', { className: 'min-w-48' }),
  textColumn('keywords', 'Sub-concerns', {
    className: 'min-w-72',
    format: (v) => (v?.length ? <span className="whitespace-normal">{v.join(', ')}</span> : <span className="text-text-tertiary">—</span>),
  }),
  textColumn('isActive', 'On koott.in', {
    className: 'w-32 whitespace-nowrap',
    format: (v) => <Chip variant="caption" color={v ? 'lime' : 'neutral'}>{v ? 'Shown' : 'Hidden'}</Chip>,
  }),
];

/**
 * /admin/concerns and /hr/concerns: the concerns therapists are tagged with, and the sub-concerns the site's
 * search finds each one by ("family anxiety" under Anxiety disorders). Nothing is deleted: a hidden concern
 * is no longer offered, and the therapists who have it keep it.
 */
export default function ConcernsPage() {
  const data = useCachedLoad(...CONCERNS_CACHE, fetchConcerns);
  const rows = useMemo(() => (data.data?.concerns || []).map((c) => ({ ...c, id: c.value })), [data.data]);
  const [form, setForm] = useState(null); // { concern: null | concern }; it stays while the drawer closes
  const [isOpen, setIsOpen] = useState(false);
  const concern = form?.concern || null;
  const initialValues = useMemo(() => valuesOf(concern), [concern]);
  const open = (c) => {
    setForm({ concern: c });
    setIsOpen(true);
  };

  return (
    <KitPage
      title="Concerns"
      description="What therapists help with. A client who searches for a sub-concern finds the concern it is under."
      actions={
        <>
          <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={data.reload} disabled={data.isLoading}>Refresh</Button>
          <Button size="small" leadingIcon={RiAddLine} onClick={() => open(null)} disabled={!data.hasLoaded}>New concern</Button>
        </>
      }
    >
      <AdminTable
        aria-label="Concerns"
        className="min-w-0"
        list={staticList({ rows, isLoading: data.isLoading, hasLoaded: data.hasLoaded, error: data.error, reload: data.reload })}
        columns={COLUMNS}
        rowLabel={(c) => c.label}
        onRowClick={open}
        primaryAction={(c) => ({ label: 'Edit', variant: 'secondary', onAction: () => open(c) })}
        noun="concerns"
        emptyMessage="No concerns yet."
      />
      <FormDrawer
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={concern ? 'Edit concern' : 'New concern'}
        description={concern?.label}
        initialValues={initialValues}
        validate={(v) => errorsOf(v, concern, rows)}
        onSubmit={async (v) => {
          try {
            return await adminApi.saveTagOption(bodyOf(v, concern, rows));
          } catch (error) {
            if (error?.code === 'INVALID_KEYWORDS') error.errors = { keywords: error.message };
            throw error;
          }
        }}
        onSaved={() => {
          toast.success(concern ? 'Concern saved.' : 'Concern added. You can now pick it in Edit profile of a therapist.');
          clearConcernsCache();
          data.reload();
        }}
        submitLabel={concern ? 'Save changes' : 'Add concern'}
      >
        {(f) => (
          <>
            <Input label="Name" isRequired autoComplete="off" maxLength={LABEL_MAX} {...f.field('label')} />
            <Textarea
              label="Sub-concerns (one per line)"
              rows={8}
              placeholder={'Social anxiety\nFamily anxiety'}
              hint="Words people search for. They are only for the search and are not shown on a therapist’s profile."
              {...f.field('keywords')}
            />
            <Checkbox isSelected={f.values.isActive} onChange={(on) => f.setValue('isActive', on)}>Show on koott.in</Checkbox>
          </>
        )}
      </FormDrawer>
    </KitPage>
  );
}
