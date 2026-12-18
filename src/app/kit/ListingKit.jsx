'use client';

import { useRef, useState } from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';
import { TopBar } from '@/components/composites/TopBar';
import { FilterChipRow } from '@/components/composites/FilterChipRow';
import { FilterSheet } from '@/components/composites/FilterSheet';
import { TherapistGrid } from '@/components/sections/TherapistGrid';
import { Button } from '@/components/primitives/Button';
import { MODE_OPTIONS } from '@/lib/filters/therapistFilters';
import { CHILD_TEEN, CHILD_TEEN_LABEL } from '@/lib/filters/childTeen';
import { QUALIFICATION } from '@/lib/filters/qualifications';
import { FILTER_PANES, chipsFor } from '@/components/composites/TherapistFilters/filterConfig';
import { Section } from './KitLayout';
import styles from './kit.module.css';

/* Story 4.1: the parts the therapist listing adds or reuses with a new prop, in
   the 12 Dec look: TopBar (Home's bar, shared), FilterChipRow's `filtersActive`
   and `reveal`, FilterSheet's `searchPlaceholder` on the listing's seven panes,
   and the TherapistGrid section. e2e/journeys/kit.journey.mjs checks them at
   390 and 1280. */

/* The listing's seven panes in its own rail order and labels (D2.6
   composites/TherapistFilters FILTER_PANES: Concerns, Expertise, Approaches,
   Languages, Availability, Price, Mode; D8 drops the old Conditions pane), each
   with a few example options. */
const OPTIONS = {
  expertise: [
    { value: 'anxiety-disorders', label: 'Anxiety disorders' },
    { value: 'depressive-disorders', label: 'Depressive disorders' },
    { value: 'relationship-skills', label: 'Relationship skills' },
    { value: 'stress-management', label: 'Stress management' },
    { value: 'addiction', label: 'Addiction' },
    { value: 'anger-management', label: 'Anger management' },
    { value: CHILD_TEEN, label: CHILD_TEEN_LABEL },
  ],
  [QUALIFICATION]: [
    { value: 'role-clinical-psychologist', label: 'Clinical Psychologist', group: 'Role' },
    { value: 'role-psychiatrist', label: 'Psychiatrist', group: 'Role' },
    { value: 'degree-mphil', label: 'M.Phil', group: 'Degree' },
    { value: 'degree-md', label: 'MD', group: 'Degree' },
  ],
  approach: [{ value: 'cbt', label: 'CBT' }, { value: 'act', label: 'ACT' }],
  language: [{ value: 'Malayalam', label: 'Malayalam' }, { value: 'English', label: 'English' }],
  availability: [{ value: 'today', label: 'Today' }],
  price: [{ value: 'under-1000', label: 'Under ₹1,000' }],
  mode: MODE_OPTIONS,
};
const PANES = FILTER_PANES.map((p) => ({ ...p, options: OPTIONS[p.id] }));

const card = (id, name, role, photo) => ({
  therapist: { id, name, role, photo, voice: null, years: 7, price: 1300, languages: ['Malayalam', 'English'], tags: ['Anxiety', 'Parenting'] },
  nextAt: null,
  slotsOnDay: null,
  profileHref: '#listing-parts',
  bookHref: '#listing-parts',
});
const GRID = [
  card('kit-grid-1', 'Anjali Thomas', 'Child Psychologist', '/avatars/kianna-vaccaro.webp'),
  card('kit-grid-2', 'Joseph Kurian', 'Psychologist', '/avatars/jaydon-aminoff.webp'),
];

export function ListingKit() {
  const scope = useRef(null);
  const [open, setOpen] = useState(false);
  const [reveal, setReveal] = useState(null);
  // A price applied: no chip shows it, so "Filters" turns green on its own.
  const [applied, setApplied] = useState({ price: ['under-1000'] });

  return (
    <div className={styles.kit} id="kit-listing" data-testid="listing-kit">
    <Section
      id="listing-parts"
      title="TopBar, TherapistGrid and the listing's filter props"
      note={'The therapist listing\'s parts: Home\'s top bar (shared), "Filters" green for a pane with no chip (filtersActive), an active chip scrolled into view (reveal), the seven-pane sheet with Figma\'s pane-search placeholder, and the grid section (one column on phones, up to three on a laptop).'}
    >
      <div ref={scope} data-k-skin="dec12" className={styles.listingDemo} data-testid="listing-demo">
        <UNSAFE_PortalProvider getContainer={() => scope.current}>
          <TopBar onMenu={() => {}} onLogIn={() => {}} links={[{ href: '#listing-parts', label: 'How it works' }]} />
          <div className={styles.filterDemo}>
            <FilterChipRow chips={chipsFor(applied)} onOpen={() => setOpen(true)} filtersActive reveal={reveal} aria-label="Filters, a price applied (example)" />
          </div>
          <div className={styles.listingDemoActions}>
            <Button kind="secondary" size="sm" onPress={() => setReveal({ id: 'availability' })}>Show the Availability chip</Button>
            <Button kind="secondary" size="sm" onPress={() => setOpen(true)}>Open the listing sheet</Button>
          </div>
          <FilterSheet
            isOpen={open}
            onOpenChange={setOpen}
            panes={PANES}
            applied={applied}
            openOn="expertise"
            onApply={(next) => setApplied(next)}
            searchPlaceholder="Search for therapists"
          />
          <TherapistGrid items={GRID} aria-label="Therapists (example)" />
        </UNSAFE_PortalProvider>
      </div>
    </Section>
    </div>
  );
}

export default ListingKit;
