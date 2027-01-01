'use client';

import { useRef, useState } from 'react';
import { TherapistFilters } from '@/components/composites/TherapistFilters';
import { FilterChipRow } from '@/components/composites/FilterChipRow';
import { chipsFor } from '@/components/composites/TherapistFilters/filterConfig';
import { TYPE_LOOK } from '@/lib/filters/filterLook';
import { withConditions } from '@/lib/filters/therapistFilters';
import { countMatches } from '@/lib/filters/selection';
import { Section } from './KitLayout';
import { KIT_PANES, KIT_PEOPLE, KIT_VOCAB } from './filterKitData';
import styles from './kit.module.css';

/* The filter row, its menus and the sheet (story 3.15; 31 Dec design) that Home, the
   listing and /online-therapy share, inside data-k-skin="dec12" as those pages draw
   them. e2e/journeys/kit.journey.mjs checks them at 390 and 1280. */

const PEOPLE = withConditions(KIT_PEOPLE, KIT_VOCAB);
const EXAMPLE = { type: ['consultant-psychologist'], expertise: ['stress-management', 'loneliness'] };

export function FilterKit() {
  const scope = useRef(null);
  const [applied, setApplied] = useState({});

  return (
    <Section
      id="filter-chip-row"
      title="TherapistFilters"
      note={'The filter row, its menus and its sheet (Home, the listing, /online-therapy). A pill opens its own menu, "Filters" the sheet. Choices stay a draft until Done or Show therapists; a tap outside keeps the old filters; Clear offers Undo for 5 seconds.'}
    >
      <div ref={scope} data-k-skin="dec12" className={styles.filterDemo} data-testid="filter-demo">
        <TherapistFilters
          panes={KIT_PANES}
          applied={applied}
          onApply={(next) => setApplied(next)}
          count={(selection) => countMatches(PEOPLE, selection)}
          getPortalContainer={() => scope.current}
        />
        <FilterChipRow
          type={{ id: 'type', option: TYPE_LOOK[0], on: true }}
          chips={chipsFor(EXAMPLE, KIT_PANES)}
          count={2}
          aria-label="Filters, two on (example)"
        />
        <output className={styles.filterApplied} data-testid="filter-applied">{JSON.stringify(applied)}</output>
      </div>
    </Section>
  );
}

export default FilterKit;
