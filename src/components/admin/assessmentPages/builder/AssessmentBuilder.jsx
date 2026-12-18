'use client';

import { useEffect, useState } from 'react';
import { RiExternalLinkLine } from '@remixicon/react';
import BuilderPreview from '@/components/admin/cms/builder/BuilderPreview';
import PageBuilder from '@/components/admin/cms/builder/PageBuilder';
import SectionEditor from '@/components/admin/cms/builder/SectionEditor';
import SeoSection from '@/components/admin/cms/builder/SeoSection';
import { STATUSES, savePayload } from '@/components/admin/cms/builder/builderForm';
import { Choice, NumberInput, TextInput } from '@/components/admin/cms/builder/fields';
import usePageDraft from '@/components/admin/cms/builder/usePageDraft';
import { Button } from '@/components/board/base/buttons/button';
import { toast } from '@/components/board/base/toast/toast';
import { publicApi } from '@/lib/api/public';
import AssignedDoctors from './AssignedDoctors';
import { ASSESSMENT_CATEGORIES, ASSESSMENT_NEW_ITEMS, assessmentFormValues, emptyAssessment } from './assessmentForm';
import { ASSESSMENT_ELEMENTS, ASSESSMENT_SECTIONS, ASSESSMENT_SEO } from './sections';

/**
 * The Assessment page builder (story 16.3c), on BoardUI parts: what was
 * components/AssessmentsPageBuilder.jsx, with the same props, fields, words,
 * checks and save. The form lives in assessmentForm.js, the sections' words
 * in sections.js, the screen in cms/builder/PageBuilder.jsx; the bar keeps the
 * page's path and View Live.
 *
 * Props: assessmentId or serviceId (an edit), initialData (the loaded page),
 * onSubmit(body), onCancel, loading (saving), backHref (the Assessments list
 * of the person's dashboard).
 */
export default function AssessmentBuilder({
  serviceId,
  assessmentId,
  initialData = null,
  onSubmit,
  onCancel,
  loading = false,
  backHref = '/admin/assessments',
}) {
  const draft = usePageDraft({
    empty: emptyAssessment,
    fromRow: assessmentFormValues,
    initialData,
    newItems: ASSESSMENT_NEW_ITEMS,
  });
  const { form, setForm, change } = draft;
  const [therapists, setTherapists] = useState([]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await publicApi.therapists.all();
        const list = data?.data?.psychologists || [];
        if (mounted) setTherapists(list); // every therapist, for Assigned Doctors
      } catch (_) {}
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleSave = () => {
    const isEdit = Boolean(serviceId || assessmentId);
    const result = savePayload(form, { isEdit });
    if (result.error) {
      toast.error(result.error);
      return;
    }
    if (!isEdit && result.slug !== form.slug) setForm((prev) => ({ ...prev, slug: result.slug }));
    onSubmit(result.data);
  };

  const basic = (
    <>
      <TextInput
        label="Slug"
        value={form.slug}
        onChange={(v) => change('slug', v)}
        placeholder="e.g., adhd-assessment"
        help="Used in the page URL. Only lowercase letters, numbers, and hyphens."
      />
      <Choice label="Status" value={form.status} options={STATUSES} onChange={(v) => change('status', v)} />
      <Choice
        label="Menu Category (Assessments)"
        value={form.category}
        options={ASSESSMENT_CATEGORIES}
        onChange={(v) => change('category', v)}
        help="Choose which submenu this page will appear under in the header"
      />
      <NumberInput
        label="Menu Order"
        value={form.menu_order}
        onChange={(v) => change('menu_order', parseInt(v) || 0)}
        help="Lower numbers appear first in the menu (0 = first)"
      />
    </>
  );

  const renderEditor = (type) => {
    if (type === 'seo') return <SeoSection form={form} change={change} words={ASSESSMENT_SEO} />;
    if (type === 'assigned_doctors') return <AssignedDoctors form={form} change={change} therapists={therapists} />;
    const section = ASSESSMENT_SECTIONS[type];
    return section ? <SectionEditor section={section} draft={draft} /> : null;
  };

  return (
    <PageBuilder
      panelTitle="Page Builder"
      backHref={backHref}
      backLabel="Back to Assessments"
      barTitle={form.slug ? `/assessments/${form.slug}` : 'New Assessment Page'}
      barActions={
        <Button
          type="button"
          variant="secondary"
          size="small"
          trailingIcon={RiExternalLinkLine}
          disabled={!form.slug}
          onClick={() => window.open(`/assessments/${form.slug}`, '_blank')}
        >
          View Live
        </Button>
      }
      basic={basic}
      elements={ASSESSMENT_ELEMENTS}
      renderEditor={renderEditor}
      renderPreview={({ isPreviewMode, onEdit }) => (
        <BuilderPreview draft={form} section="assessments" therapists={therapists} isPreviewMode={isPreviewMode} onEdit={onEdit} />
      )}
      onCancel={onCancel}
      onSave={handleSave}
      loading={loading}
    />
  );
}
