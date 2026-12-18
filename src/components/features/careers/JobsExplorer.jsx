'use client';

/**
 * "Open roles" on /jobs (story 6.3 requirement 3; Figma 10312:10123): the
 * heading, the team chips (All · Clinical · Care team · Builders) and the
 * roles. A chip filters in place and keeps the choice in the address with
 * router.replace (`?team=<id>`; All is the bare /jobs), so the page neither
 * reloads nor scrolls. The server hands over the roles and the team it read
 * from the address (an unknown value is All).
 *
 * The chips are the Segmented primitive (react-aria Tabs: one Tab stop, arrow
 * keys) in Figma's chip look. A team with no roles shows its own line; no
 * roles at all shows the page's empty line.
 *
 * The heading (#open-roles) takes focus from "View open roles".
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { StateBlock } from '@/components/composites/StateBlock';
import { Segment, Segmented, SegmentedList } from '@/components/primitives/Segmented';
import { TabPanel } from '@/components/primitives/Tabs';
import { JobList } from '@/components/sections/JobList';
import { ALL_TEAMS, TEAMS, filterJobs, teamHref } from '@/lib/careers/teams';
import styles from './Careers.module.css';

export const ROLES_HEADING_ID = 'open-roles';
const CHIPS = [ALL_TEAMS, ...TEAMS];

/** `jobs`: [{ slug, title, team, tags }] (tags from lib/careers/teams jobTags). */
export function JobsExplorer({ jobs = [], team: initialTeam = null, copy }) {
  const router = useRouter();
  const [team, setTeam] = useState(initialTeam);

  const choose = (key) => {
    const next = key === ALL_TEAMS.id ? null : String(key);
    if (next === team) return;
    setTeam(next);
    router.replace(teamHref(next), { scroll: false });
  };

  return (
    <section className={styles.roles} aria-labelledby={ROLES_HEADING_ID}>
      <h2 id={ROLES_HEADING_ID} className={styles.rolesTitle} tabIndex={-1}>{copy.rolesTitle}</h2>
      {jobs.length ? (
        <Segmented selectedKey={team || ALL_TEAMS.id} onSelectionChange={choose} className={styles.chipsWrap}>
          <SegmentedList aria-label={copy.chipsLabel} className={styles.chips}>
            {CHIPS.map((c) => <Segment key={c.id} id={c.id} className={styles.chip} thumb={false}>{c.label}</Segment>)}
          </SegmentedList>
          {CHIPS.map((c) => {
            const shown = filterJobs(jobs, c.id === ALL_TEAMS.id ? null : c.id);
            return (
              <TabPanel key={c.id} id={c.id} className={styles.panel}>
                {shown.length
                  ? <JobList jobs={shown} />
                  : <StateBlock state="empty" empty={{ icon: 'briefcase-01', text: copy.emptyTeam }} />}
              </TabPanel>
            );
          })}
        </Segmented>
      ) : (
        <StateBlock state="empty" empty={{ icon: 'briefcase-01', text: copy.empty }} />
      )}
    </section>
  );
}

export default JobsExplorer;
