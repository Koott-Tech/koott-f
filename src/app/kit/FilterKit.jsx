'use client';

import { useRef, useState } from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';
import { FilterChipRow } from '@/components/composites/FilterChipRow';
import { FilterSheet, countIn } from '@/components/composites/FilterSheet';
import { PRICE_BANDS } from '@/lib/filters/priceBands';
import { AVAILABILITY_OPTIONS } from '@/lib/filters/therapistFilters';
import { Section } from './KitLayout';
import styles from './kit.module.css';

/* Story 3.15: the filter composites Home, the listing (4.1) and the ad landing
   (3.10) share, inside data-k-skin="dec12" as those pages draw them; the sheet
   portals into the scope. e2e/journeys/kit.journey.mjs checks them at 390 and 1280. */

const PANES = [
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
      { value: 'grief-and-loss', label: 'Grief & loss' },
      { value: 'loneliness', label: 'Loneliness' },
    ],
  },
  { id: 'language', label: 'Languages', options: [{ value: 'Malayalam', label: 'Malayalam' }, { value: 'English', label: 'English' }, { value: 'Hindi', label: 'Hindi' }] },
  { id: 'availability', label: 'Availability', options: AVAILABILITY_OPTIONS },
  { id: 'price', label: 'Price', options: PRICE_BANDS.map(({ value, label }) => ({ value, label })) },
];
const CHIP_LABELS = { expertise: 'Expertise', language: 'Language', availability: 'Availability', price: 'Price' };

export function FilterKit() {
  const scope = useRef(null);
  const [applied, setApplied] = useState({});
  const [open, setOpen] = useState(false);
  const [openOn, setOpenOn] = useState(null);
  const chips = PANES.map((p) => ({ id: p.id, label: CHIP_LABELS[p.id], count: countIn(applied, p.id) }));

  return (
    <Section
      id="filter-chip-row"
      title="FilterChipRow and FilterSheet"
      note={'The filter row and its staged sheet (Home, the listing, /lp). A chip opens its pane, "Filters" the first applied pane. Ticks change only the draft; Clear All clears the draft; Apply Filter applies and closes; any other close drops the draft. Shown in the 12 Dec look.'}
    >
      <div ref={scope} data-k-skin="dec12" className={styles.filterDemo} data-testid="filter-demo">
        <UNSAFE_PortalProvider getContainer={() => scope.current}>
          <FilterChipRow chips={chips} onOpen={(id) => { setOpenOn(id); setOpen(true); }} />
          <FilterChipRow chips={chips.map((c, i) => ({ ...c, count: i === 0 ? 2 : 0 }))} onOpen={() => {}} aria-label="Filters, one applied (example)" />
          <output className={styles.filterApplied} data-testid="filter-applied">{JSON.stringify(applied)}</output>
          <FilterSheet isOpen={open} onOpenChange={setOpen} panes={PANES} applied={applied} openOn={openOn} onApply={(next) => setApplied(next)} />
        </UNSAFE_PortalProvider>
      </div>
    </Section>
  );
}

export default FilterKit;
