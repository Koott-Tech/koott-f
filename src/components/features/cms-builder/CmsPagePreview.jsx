'use client';

/**
 * The admin builders' preview (story 7.2 requirement 4): the draft drawn by
 * the real ServicePage template, through the same mapping as the public page
 * (lib/servicePage/cmsAdapter servicePageFromCms), so staff see what visitors
 * will. Each section the builder edits stays clickable: `renderEditable(edit,
 * node)` is the builder's own wrapper (its hover ring and click to open that
 * editor). The therapist cards are the builder's list (the first three);
 * better parenting's blog teasers are read here, as the old BlogTeaser read
 * them in the browser.
 *
 *   <CmsPagePreview draft={formData} section="assessments" therapists={therapists} renderEditable={renderEditableElement} />
 */
import { useEffect, useState } from 'react';
import { ServicePage } from '@/components/templates/ServicePage';
import { publicApi } from '@/lib/api/public';
import { servicePageFromCms, withoutAssessmentSpecialist } from '@/lib/servicePage/cmsAdapter';
import { postsOf } from '@/lib/servicePageData';

const CARDS = 3;

export function previewSections(draft, { section, therapists = [], posts = null }) {
  const rows = section === 'better-parenting' ? withoutAssessmentSpecialist(therapists || []) : (therapists || []);
  const cards = rows.slice(0, CARDS).map((row) => ({ row }));
  return servicePageFromCms(draft, { section, therapists: cards, posts }).sections;
}

export function CmsPagePreview({ draft, section, therapists = [], renderEditable }) {
  const [posts, setPosts] = useState(null);
  const wantsPosts = section === 'better-parenting';

  useEffect(() => {
    if (!wantsPosts) return undefined;
    let live = true;
    publicApi.blogs.list({ status: 'published', limit: 3 })
      .then((json) => { if (live) setPosts(postsOf(json)); })
      .catch(() => {});
    return () => { live = false; };
  }, [wantsPosts]);

  const sections = previewSections(draft, { section, therapists, posts });
  return (
    <ServicePage
      sections={sections}
      wrap={(s, node) => (s.edit && renderEditable ? renderEditable(s.edit, node) : node)}
    />
  );
}

export default CmsPagePreview;
