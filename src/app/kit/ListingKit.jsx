'use client';

import { useRef, useState } from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';
import { TopBar } from '@/components/composites/TopBar';
import { FilterChipRow } from '@/components/composites/FilterChipRow';
import { FilterSheet } from '@/components/composites/FilterSheet';
import { TherapistGrid } from '@/components/sections/TherapistGrid';
import { Button } from '@/components/primitives/Button';
import { chipsFor } from '@/components/composites/TherapistFilters/filterConfig';
import { ALL_TYPES } from '@/lib/filters/filterLook';
import { Section } from './KitLayout';
import { KIT_PANES } from './filterKitData';
import styles from './kit.module.css';

/* Story 4.1: the parts the therapist listing adds or reuses, in the 12 Dec look: TopBar
   (Home's bar, shared), FilterChipRow's `reveal`, FilterSheet on its own, and the
   TherapistGrid section. e2e/journeys/kit.journey.mjs checks them at 390 and 1280. */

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
  const [applied, setApplied] = useState({ price: ['under-1000'] });

  return (
    <div className={styles.kit} id="kit-listing" data-testid="listing-kit">
    <Section
      id="listing-parts"
      title="TopBar, TherapistGrid and the listing's filter props"
      note={'The therapist listing\'s parts: Home\'s top bar (shared), a pill scrolled into view (reveal), the filter sheet, and the grid section (one column on phones, up to three on a laptop).'}
    >
      <div ref={scope} data-k-skin="dec12" className={styles.listingDemo} data-testid="listing-demo">
        <UNSAFE_PortalProvider getContainer={() => scope.current}>
          <TopBar onMenu={() => {}} onLogIn={() => {}} links={[{ href: '#listing-parts', label: 'How it works' }]} />
          <div className={styles.filterDemo}>
            <FilterChipRow
              type={{ id: 'type', option: ALL_TYPES, on: false }}
              chips={chipsFor(applied, KIT_PANES)}
              count={1}
              onFilters={() => setOpen(true)}
              reveal={reveal}
              aria-label="Filters, a price applied (example)"
            />
          </div>
          <div className={styles.listingDemoActions}>
            <Button kind="secondary" size="sm" onPress={() => setReveal({ id: 'availability' })}>Show the Availability chip</Button>
            <Button kind="secondary" size="sm" onPress={() => setOpen(true)}>Open the listing sheet</Button>
          </div>
          <FilterSheet
            isOpen={open}
            onOpenChange={setOpen}
            panes={KIT_PANES}
            applied={applied}
            openOn="expertise"
            onApply={(next) => setApplied(next)}
          />
          <TherapistGrid items={GRID} aria-label="Therapists (example)" />
        </UNSAFE_PortalProvider>
      </div>
    </Section>
    </div>
  );
}

export default ListingKit;
