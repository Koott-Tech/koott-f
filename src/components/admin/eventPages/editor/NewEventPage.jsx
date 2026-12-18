'use client';

import { EVENT_BASE } from '@/lib/wixPaths';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import BoardRoot from '@/components/admin/BoardRoot';
import { LinkButton } from '@/components/admin/cms/builder/PageBuilder';
import { Choice, LongText, TextInput } from '@/components/admin/cms/builder/fields';
import { CARD, KitPage, PageSpinner } from '@/components/admin/kit/pageUi';
import { Button } from '@/components/board/base/buttons/button';
import { Input } from '@/components/board/base/input/input';
import { SpinnerGlyph } from '@/components/board/base/spinner/spinner';
import { useAuth } from '@/contexts/AuthContext';
import { adminApi } from '@/lib/api/staff';
import { cx } from '@/lib/board/cx';
import { useDashBase } from '@/lib/dashBase';
import { ErrorLine } from './eventFields';
import { EMPTY_NEW_PAGE, STATUS_OPTIONS, createPayload, createProblem, withTitle } from './eventPageForm';

/**
 * A new event page (story 16.3d), /admin/events-cms/create (/marketing
 * re-exports it), on BoardUI parts in the staff shell. As the old page: the
 * title fills the slug and both SEO fields until each is typed over, a slug
 * is needed (the browser's own check, then "Please enter an event title or
 * slug."), "Create & edit content" sends POST /event-pages/admin
 * (eventPageForm.createPayload) and opens the new page's editor; Cancel goes
 * back to the person's own list (useDashBase).
 */

const ROLES = ['admin', 'marketing'];
const SpinnerIcon = ({ className }) => <SpinnerGlyph size="sm" className={cx(className, 'text-current')} />;

/** The browser's own message for a field that fails its check. */
const browserMessage = ({ validationErrors }) => validationErrors.join(' ');

export default function NewEventPage() {
  const { isAuthenticated, hasAnyRole, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const base = `${useDashBase()}/events-cms`;
  const [form, setForm] = useState(EMPTY_NEW_PAGE);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const allowed = !authLoading && isAuthenticated() && hasAnyRole(ROLES);

  useEffect(() => {
    if (!authLoading && (!isAuthenticated() || !hasAnyRole(ROLES))) router.push('/');
    // Who may open it is read once the session is in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading]);

  const submit = async (e) => {
    e.preventDefault();
    const problem = createProblem(form);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await adminApi.createEventPage(createPayload(form));
      if (res?.success && res.data?.id) {
        router.push(`${base}/${res.data.id}/edit`);
      } else {
        setError(res?.message || res?.error || 'Create failed');
      }
    } catch (err) {
      setError(err?.message || 'Create failed');
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) {
    return (
      <BoardRoot toaster={false}>
        <PageSpinner label="Loading…" />
      </BoardRoot>
    );
  }
  if (!allowed) return null;

  return (
    <KitPage title="New event page" description="Content uses site defaults until you edit sections." maxWidth="max-w-lg">
      <form onSubmit={submit} className={cx(CARD, 'flex flex-col gap-4 p-4')}>
        {error ? <ErrorLine>{error}</ErrorLine> : null}
        <TextInput
          label="Event title"
          value={form.eventTitle}
          onChange={(v) => setForm((f) => withTitle(f, v))}
          placeholder="e.g. Parenting Communication Workshop"
        />
        <Input
          label="URL slug"
          size="small"
          isRequired
          value={form.slug}
          onChange={(v) => setForm((f) => ({ ...f, slugEdited: true, slug: v }))}
          hint={`Public URL: ${EVENT_BASE}/${form.slug.trim() || 'your-event-slug'}`}
          errorMessage={browserMessage}
        />
        <Choice label="Status" value={form.status} onChange={(v) => setForm((f) => ({ ...f, status: v }))} options={STATUS_OPTIONS} />
        <TextInput label="SEO title" value={form.seoTitle} onChange={(v) => setForm((f) => ({ ...f, seoTitleEdited: true, seoTitle: v }))} />
        <LongText
          label="SEO description"
          rows={3}
          value={form.seoDescription}
          onChange={(v) => setForm((f) => ({ ...f, seoDescriptionEdited: true, seoDescription: v }))}
        />
        <div className="flex flex-wrap gap-3 pt-2">
          <Button type="submit" disabled={saving} leadingIcon={saving ? SpinnerIcon : undefined}>
            {saving ? 'Creating…' : 'Create & edit content'}
          </Button>
          <LinkButton href={base} variant="secondary">
            Cancel
          </LinkButton>
        </div>
      </form>
    </KitPage>
  );
}
