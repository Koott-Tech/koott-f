/**
 * /jobs, Careers on the 12 Dec design (story 6.3 requirement 3; Figma Careers
 * v2 10312:10072): the warm hero with "View open roles", "Where you could fit",
 * "Open roles" with the team chips (`?team=`, filtered in place), and "Don't
 * see your role?" with the general application form.
 *
 * The roles are read on the server from koott-b (tag `careers`, 5 minutes).
 * A failed read shows the error line with Try again; nothing made up stands
 * in. The page keeps live koott.in's title, description and canonical (bare
 * /jobs for every ?team=) and its visually hidden h1. /career and
 * /career/<slug> reach here by one 308 (next.config.mjs).
 */
import { StateBlock } from '@/components/composites/StateBlock';
import { ApplySheet } from '@/components/features/careers/ApplySheet';
import { JobsExplorer, ROLES_HEADING_ID } from '@/components/features/careers/JobsExplorer';
import { ViewRoles } from '@/components/features/careers/ViewRoles';
import styles from '@/components/features/careers/Careers.module.css';
import { RetryRead } from '@/components/features/blog/RetryRead';
import { HubHero } from '@/components/sections/HubHero';
import { ShapeCardGrid } from '@/components/sections/ShapeCardGrid';
import base from '@/components/templates/ServicePage/ServicePage.module.css';
import { CAREERS_COPY } from '@/data/careersPage';
import { publicApi } from '@/lib/api/public';
import { jobTags, parseTeam } from '@/lib/careers/teams';
import { buildMetadata, PAGE_SEO } from '@/lib/seo';

const TTL = 300;

export const metadata = buildMetadata(PAGE_SEO.careers);

/** The published roles as the list draws them, or null when koott-b fails. */
async function loadRoles() {
  try {
    const json = await publicApi.careers.list({ limit: 100, revalidate: TTL });
    const rows = json?.data?.careers || json?.careers || (Array.isArray(json?.data) ? json.data : null) || (Array.isArray(json) ? json : []);
    return (Array.isArray(rows) ? rows : [])
      .filter((r) => r?.slug && r?.title)
      .map((r) => ({ slug: r.slug, title: r.title, team: r.team ?? null, tags: jobTags(r) }));
  } catch {
    return null;
  }
}

export default async function JobsPage(props) {
  const sp = (await props.searchParams) || {};
  const team = parseTeam(sp.team);
  const roles = await loadRoles();
  const copy = CAREERS_COPY;

  return (
    <div className={base.root} data-k-skin="dec12" data-page="careers">
      <h1 className={styles.visuallyHidden}>{copy.h1}</h1>
      <HubHero
        tone="warm"
        headingLevel={2}
        titleId="careers-hero-title"
        title={copy.heroTitle}
        lead={copy.heroLead}
        art={{ src: '/design/careers/team.webp', alt: '', position: '37.85% 50%' }}
      >
        <ViewRoles label={copy.viewRoles} />
      </HubHero>
      <ShapeCardGrid look="careers" title={copy.fitTitle} items={copy.fit} />
      {roles ? (
        <JobsExplorer jobs={roles} team={team} copy={{ rolesTitle: copy.rolesTitle, chipsLabel: copy.chipsLabel, empty: copy.empty, emptyTeam: copy.emptyTeam }} />
      ) : (
        <section className={styles.roles} aria-labelledby={ROLES_HEADING_ID}>
          <h2 id={ROLES_HEADING_ID} className={styles.rolesTitle} tabIndex={-1}>{copy.rolesTitle}</h2>
          <RetryRead skeleton={<StateBlock state="loading" />} />
        </section>
      )}
      <section className={styles.band} aria-labelledby="careers-open-title">
        <h2 id="careers-open-title" className={styles.bandTitle}>{copy.openTitle}</h2>
        <p className={styles.bandText}>{copy.openText}</p>
        <p className={styles.bandEmail}>{copy.openEmail}</p>
        <ApplySheet
          look="pill"
          pill={{ tone: 'light', size: 'lg', className: styles.bandPill }}
          label={copy.openAction}
          title={copy.openTitle}
          description={copy.openSheetText}
          idPrefix="general"
        />
      </section>
    </div>
  );
}
