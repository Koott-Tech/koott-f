'use client';

import { useState } from 'react';
import { Bill, PriceRow } from '@/components/composites/Bill';
import { StepHeader } from '@/components/composites/StepHeader';
import { Labelled, Section } from './KitLayout';
import styles from './kit.module.css';

/* Story 3.3: the two composites Booking draws (Figma "Booking Flow" 7858:85648),
   in the 12 Dec look (data-k-skin="dec12" on this column, as Booking puts it on
   its root). The payment result and receipts (E04, E05) reuse them.
   e2e/journeys/kit.journey.mjs checks them at 390 and 1280. */

export function BookingKit() {
  const [backs, setBacks] = useState(0);
  const back = () => setBacks((n) => n + 1);
  return (
    <div className={styles.kit} id="kit-booking" data-testid="booking-kit" data-k-skin="dec12">
      <Section id="step-header" title="StepHeader" note="A stepped flow's top bar: the round back button, the therapist in a pill, and a spacer so the pill stays centred. It can say &ldquo;Step n of N&rdquo; at the end; Booking leaves that off, as Figma draws none.">
        <div className={styles.availDemo} data-testid="step-header-demo">
          <Labelled label="As Booking draws it">
            <div className={styles.bookingCol}>
              <StepHeader onBack={back} name="Meera Nair" photo="/avatars/maria-lubin.webp" />
            </div>
          </Labelled>
          <Labelled label="With the step label">
            <div className={styles.bookingCol}>
              <StepHeader onBack={back} name="Meera Nair" step={2} steps={5} />
            </div>
          </Labelled>
          <p data-testid="step-header-backs">Back pressed {backs} times</p>
        </div>
      </Section>

      <Section id="bill" title="Bill and PriceRow" note="Review and pay's bill: Plan Total with its working, the pack discount and coupon in the brand colour, the GST line muted, the total, and what was saved.">
        <div className={styles.cards} data-testid="bill-demo">
          <div className={styles.bookingCol}>
            <Bill total="₹3,417" saved="You saved ₹498 on this booking">
              <PriceRow label="Plan Total" detail="(3 session x ₹1,299)" value="₹3,897" strong rule="dashed" />
              <PriceRow label="Pack discount" value="− ₹298" tone="discount" tag />
              <PriceRow label="Coupon" value="− ₹200" tone="discount" tag />
              <PriceRow label="Govt. Taxes" value="₹18" tone="muted" tag />
            </Bill>
          </div>
          <div className={styles.bookingCol}>
            <Bill total="₹1,500">
              <PriceRow label="Plan Total" value="₹1,500" strong />
            </Bill>
          </div>
        </div>
      </Section>
    </div>
  );
}

export default BookingKit;
