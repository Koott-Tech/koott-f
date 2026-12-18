'use client';

import { EVENT_BASE } from '@/lib/wixPaths';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RiArrowLeftLine, RiSave3Line } from '@remixicon/react';
import BoardRoot from '@/components/admin/BoardRoot';
import { Choice, LongText, TextInput } from '@/components/admin/cms/builder/fields';
import { CARD, PageSpinner } from '@/components/admin/kit/pageUi';
import { Button } from '@/components/board/base/buttons/button';
import { SpinnerGlyph } from '@/components/board/base/spinner/spinner';
import { toast } from '@/components/board/base/toast/toast';
import { useAuth } from '@/contexts/AuthContext';
import { adminApi } from '@/lib/api/staff';
import { cx } from '@/lib/board/cx';
import { useDashBase } from '@/lib/dashBase';
import EventBuilderLayout from './EventBuilderLayout';
import EventCmsSections from './EventCmsSections';
import EventPreview from './EventPreview';
import { EditorSection, ErrorLine } from './eventFields';
import { STATUS_OPTIONS, editFormFrom, updatePayload } from './eventPageForm';

/**
 * An event page's editor (story 16.3d), /admin/events-cms/[id]/edit
 * (/marketing re-exports it), on BoardUI parts in the staff shell. The load,
 * the save, the body it sends (eventPageForm.js), the words and the flow are
 * the old page's: Publishing & SEO, then the page's content sections, the
 * public page beside them; "Saved" and "Saved successfully for event: <slug>"
 * (now a toast) after a save, the error line at the top of the editor when a
 * save is refused, and "Back to list" alone when the page won't load. Every
 * way back is the person's own list (useDashBase).
 *
 * Props: id, the event page to edit.
 */

const ROLES = ['admin', 'marketing'];
const SpinnerIcon = ({ className }) => <SpinnerGlyph size="sm" className={cx(className, 'text-current')} />;

export default function EventPageEditor({ id }) {
  const { isAuthenticated, hasAnyRole, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const base = `${useDashBase()}/events-cms`;
  const [row, setRow] = useState(null);
  const [form, setForm] = useState(null);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedFlash, setSavedFlash] = useState(false);
  const scrollRef = useRef(null);
  const allowed = !authLoading && isAuthenticated() && hasAnyRole(ROLES);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated() || !hasAnyRole(ROLES)) {
      router.push('/');
      return;
    }
    if (!id) return;
    let live = true;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const res = await adminApi.getEventPageAdmin(id);
        if (!live) return;
        if (!res?.success || !res.data) {
          setError(res?.message || 'Not found');
          setRow(null);
          setForm(null);
          return;
        }
        setRow(res.data);
        setForm(editFormFrom(res.data));
        setRevision((v) => v + 1);
      } catch (e) {
        if (live) setError(e?.message || 'Load failed');
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => {
      live = false;
    };
    // Who may open it is read once the session is in; then the page loads once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, id]);

  const change = (patch) => setForm((f) => ({ ...f, ...patch }));
  // Each change to the content draws the preview afresh, as before.
  const setCms = (updater) => {
    setForm((f) => ({ ...f, cms: typeof updater === 'function' ? updater(f.cms) : updater }));
    setRevision((v) => v + 1);
  };

  const showSaveError = (msg) => {
    setError(msg);
    scrollRef.current?.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  const save = async (e) => {
    e?.preventDefault?.();
    if (!id || !form?.cms) {
      showSaveError('Could not save because editor state is not ready. Refresh and try again.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await adminApi.updateEventPage(id, updatePayload(form));
      if (res?.success) {
        const next = res.data || row;
        setSavedFlash(true);
        window.setTimeout(() => setSavedFlash(false), 2800);
        toast.success(`Saved successfully for event: ${next?.slug || 'this event'}`, { duration: 2600 });
        if (res.data) setRow(res.data);
      } else {
        showSaveError(res?.message || 'Save failed');
      }
    } catch (err) {
      showSaveError(err?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || (allowed && loading)) {
    return (
      <BoardRoot toaster={false}>
        <PageSpinner label="Loading" />
      </BoardRoot>
    );
  }
  if (!allowed) return null;

  if (error && !row) {
    return (
      <BoardRoot toaster={false}>
        <div className="p-4 sm:p-8">
          <div className={cx(CARD, 'flex max-w-lg flex-col items-start gap-4 p-4')}>
            <ErrorLine>{error}</ErrorLine>
            <Button type="button" variant="secondary" size="small" leadingIcon={RiArrowLeftLine} onClick={() => router.push(base)}>
              Back to list
            </Button>
          </div>
        </div>
      </BoardRoot>
    );
  }

  return (
    <EventBuilderLayout
      slug={row?.slug}
      savedFlash={savedFlash}
      backHref={base}
      liveHref={`${EVENT_BASE}/${row?.slug}`}
      scrollRef={scrollRef}
      errorBanner={error && row ? <ErrorLine className="mb-4">{error}</ErrorLine> : null}
      saveButton={
        <Button type="button" size="small" disabled={saving} leadingIcon={saving ? SpinnerIcon : RiSave3Line} onClick={save}>
          {saving ? 'Saving…' : 'Save changes'}
        </Button>
      }
      editor={
        form ? (
          <form id="event-cms-editor-form" onSubmit={save} className="flex min-w-0 flex-col gap-4">
            <EditorSection title="Publishing & SEO" sectionKey="publishing-seo">
              <Choice label="Status" value={form.status} onChange={(v) => change({ status: v })} options={STATUS_OPTIONS} />
              <TextInput
                label="Canonical URL"
                value={form.canonicalUrl}
                onChange={(v) => change({ canonicalUrl: v })}
                placeholder="https://www.koott.in/event-details/…"
              />
              <TextInput label="SEO title" value={form.seoTitle} onChange={(v) => change({ seoTitle: v })} />
              <LongText label="SEO description" rows={3} value={form.seoDescription} onChange={(v) => change({ seoDescription: v })} />
            </EditorSection>
            <EventCmsSections cms={form.cms} setCms={setCms} />
          </form>
        ) : null
      }
      preview={form ? <EventPreview row={row} cms={form.cms} revision={revision} /> : null}
    />
  );
}
