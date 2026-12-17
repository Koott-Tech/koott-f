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
import { Section } from './KitLayout';
import styles from './kit.module.css';

/* Story 4.1: the parts the therapist listing adds or reuses with a new prop, in
   the 12 Dec look: TopBar (Home's bar, shared), FilterChipRow's `filtersActive`
   and `reveal`, FilterSheet's `searchPlaceholder` on the listing's seven panes,
   and the TherapistGrid section. e2e/journeys/kit.journey.mjs checks them at
   390 and 1280. */

const PANES = [
  { id: 'condition', label: 'Conditions', options: [{ value: 'anxiety', label: 'Anxiety' }, { value: 'depression', label: 'Depression' }] },
  {
    id: 'expertise',
    label: 'Expertise',
    options: [
      { value: 'anxiety-disorders', label: 'Anxiety disorders' },
      { value: 'depressive-disorders', label: 'Depressive disorders' },
      { value: 'relationship-skills', label: 'Relationship skills' },
      { value: 'stress-management', label: 'Stress management' },
      { value: 'addiction', label: 'Addiction' },
      { value: 'anger-management', label: 'Anger management' },
      { value: CHILD_TEEN, label: CHILD_TEEN_LABEL },
    ],
  },
  { id: 'approach', label: 'Approaches', options: [{ value: 'cbt', label: 'CBT' }, { value: 'act', label: 'ACT' }] },
  { id: 'language', label: 'Languages', options: [{ value: 'Malayalam', label: 'Malayalam' }, { value: 'English', label: 'English' }] },
  { id: 'availability', label: 'Availability', options: [{ value: 'today', label: 'Today' }] },
  { id: 'price', label: 'Price', options: [{ value: 'under-1000', label: 'Under ₹1,000' }] },
  { id: 'mode', label: 'Mode', options: MODE_OPTIONS },
];

const CHIPS = [
  { id: 'expertise', label: 'Expertise' },
  { id: 'language', label: 'Language' },
  { id: 'availability', label: 'Availability' },
  { id: 'price', label: 'Price', count: 1 },
];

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
  const [applied, setApplied] = useState({ condition: ['anxiety'] });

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
            <FilterChipRow chips={CHIPS} onOpen={() => setOpen(true)} filtersActive reveal={reveal} aria-label="Filters, a condition applied (example)" />
          </div>
          <div className={styles.listingDemoActions}>
            <Button kind="secondary" size="sm" onPress={() => setReveal({ id: 'price' })}>Show the Price chip</Button>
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
