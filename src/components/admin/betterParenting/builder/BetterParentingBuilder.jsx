'use client';

import { useEffect, useState } from 'react';
import BuilderPreview from '@/components/admin/cms/builder/BuilderPreview';
import PageBuilder from '@/components/admin/cms/builder/PageBuilder';
import SectionEditor from '@/components/admin/cms/builder/SectionEditor';
import SeoSection from '@/components/admin/cms/builder/SeoSection';
import { STATUSES, savePayload } from '@/components/admin/cms/builder/builderForm';
import { Choice, NumberInput, TextInput } from '@/components/admin/cms/builder/fields';
import usePageDraft from '@/components/admin/cms/builder/usePageDraft';
import { toast } from '@/components/board/base/toast/toast';
import { publicApi } from '@/lib/api/public';
import {
  BETTER_PARENTING_NEW_ITEMS,
  betterParentingFormValues,
  emptyBetterParenting,
  removeAssessmentSpecialist,
} from './betterParentingForm';
import { BETTER_PARENTING_ELEMENTS, BETTER_PARENTING_SECTIONS, BETTER_PARENTING_SEO } from './sections';

/**
 * The Better Parenting page builder (story 16.3c), on BoardUI parts: what was
 * components/BetterParentingPageBuilder.jsx, with the same props, fields,
 * words, checks and save. The form lives in betterParentingForm.js, the
 * sections' words in sections.js, the screen in cms/builder/PageBuilder.jsx.
 *
 * Props: pageId (an edit), initialData (the loaded page), onSubmit(body),
 * onCancel, loading (saving), backHref (the Better Parenting list).
 */
export default function BetterParentingBuilder({
  pageId,
  initialData = null,
  onSubmit,
  onCancel,
  loading = false,
  backHref = '/admin/better-parenting',
}) {
  const draft = usePageDraft({
    empty: emptyBetterParenting,
    fromRow: betterParentingFormValues,
    initialData,
    newItems: BETTER_PARENTING_NEW_ITEMS,
  });
  const { form, setForm, change } = draft;
  const [therapists, setTherapists] = useState([]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await publicApi.therapists.all();
        const list = data?.data?.psychologists || [];
        if (mounted) setTherapists(removeAssessmentSpecialist(list).slice(0, 6));
      } catch (_) {}
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleSave = () => {
    const result = savePayload(form, { isEdit: Boolean(pageId) });
    if (result.error) {
      toast.error(result.error);
      return;
    }
    if (!pageId && result.slug !== form.slug) setForm((prev) => ({ ...prev, slug: result.slug }));
    onSubmit(result.data);
  };

  const basic = (
    <>
      <TextInput
        label="Slug"
        value={form.slug}
        onChange={(v) => change('slug', v)}
        placeholder="e.g., calmer-parenting"
        help="Used in the page URL. Only lowercase letters, numbers, and hyphens."
      />
      <Choice label="Status" value={form.status} options={STATUSES} onChange={(v) => change('status', v)} />
      <NumberInput
        label="Menu Order"
        value={form.menu_order}
        onChange={(v) => change('menu_order', parseInt(v) || 0)}
        help="Lower numbers appear first in the menu (0 = first)"
      />
    </>
  );

  const renderEditor = (type) =>
    type === 'seo' ? (
      <SeoSection form={form} change={change} words={BETTER_PARENTING_SEO} />
    ) : BETTER_PARENTING_SECTIONS[type] ? (
      <SectionEditor section={BETTER_PARENTING_SECTIONS[type]} draft={draft} />
    ) : null;

  return (
    <PageBuilder
      panelTitle="Better Parenting - Page Builder"
      backHref={backHref}
      backLabel="Back to Better Parenting"
      basic={basic}
      elements={BETTER_PARENTING_ELEMENTS}
      renderEditor={renderEditor}
      renderPreview={({ isPreviewMode, onEdit }) => (
        <BuilderPreview draft={form} section="better-parenting" therapists={therapists} isPreviewMode={isPreviewMode} onEdit={onEdit} tailSpace />
      )}
      onCancel={onCancel}
      onSave={handleSave}
      loading={loading}
    />
  );
}
