'use client';

/**
 * Packages (/profile/packages) on the account chassis (story 5.1). No Figma frame
 * draws it: the cards are Payments' card (8074:13442), the page the account column.
 * Today's words, call and counts: GET /clients/packages (getClientPackages, through
 * useApi), the session counts as before, five to a page.
 *
 *   loading   skeleton cards in the rows' shape
 *   empty     "No packages purchased yet" with Browse Therapists, as today
 *   error     StateBlock's error: Try again re-runs this read only; Chat with us
 *   ready     a card per pack: therapist, package, Total Sessions, Remaining,
 *             Purchased (India's day), Total Amount, and how many are left, with
 *             "Book a session" while one is left to book (story 2.4: the paid sessions'
 *             own booking, nothing to pay)
 *
 * A plan bought on Pricing (story 8.2, requirement 6) has its own card on the same
 * chassis: the plan's name (and its therapist once the first booking binds it),
 * "Valid until <date>" (India's day), Purchased and Total Amount as above, and
 * "<n> of <total> sessions left" with "Book a session" (the bound therapist's Book with
 * the plan chosen, else the therapist list). An ended plan says "Expired", a plan with
 * nothing left "All sessions used"; neither has Book.
 */

import { useState } from 'react';
import { useApi } from '@/lib/api/useApi';
import { clientReads } from '@/lib/api/client';
import { StateBlock } from '@/components/composites/StateBlock';
import { PriceRow } from '@/components/composites/Bill';
import { Avatar } from '@/components/primitives/Avatar';
import { Button } from '@/components/primitives/Button';
import { StatusPill } from '@/components/primitives/StatusPill';
import { formatCurrency } from '@/lib/format';
import { normalizeImageUrl } from '@/lib/urlNormalizer';
import { isPlanPurchase, planBookHref, planSessionsLine, planState, planValidLine } from '@/lib/planPurchases';
import { ListSkeleton, Pager, Subpage, listState } from './Subpage';
import { nameOf } from './shared';
import { packagesOf, purchasedDay, remainingLine } from './subpageData';
import shell from './account.module.css';
import styles from './subpages.module.css';
import { therapistPhoto } from '@/lib/therapistPhoto';

const PER_PAGE = 5;

function PackageCard({ pkg }) {
  const who = pkg.psychologist;
  const name = nameOf(who);
  const packageName = pkg.package?.name || pkg.plan_name;
  const canBook = Boolean(who) && Number(pkg.remaining_sessions_for_booking) > 0;
  return (
    <article className={styles.card} data-package-card="">
      {who || packageName ? (
        <div className={styles.head}>
          {who ? <Avatar name={name} src={normalizeImageUrl(therapistPhoto(who)) || undefined} size={48} decorative /> : null}
          <div className={styles.headText}>
            {who ? <p className={styles.name}>{name}</p> : null}
            {packageName ? <p className={styles.sub}><strong>Package:</strong> {packageName}</p> : null}
          </div>
        </div>
      ) : null}
      <div className={styles.rule} />
      <div className={styles.facts}>
        <PriceRow label="Total Sessions:" value={String(pkg.total_sessions)} />
        <PriceRow label="Remaining:" value={String(pkg.remaining_sessions)} />
        <PriceRow label="Purchased:" value={purchasedDay(pkg.purchased_at)} />
        <PriceRow label="Total Amount:" value={formatCurrency(pkg.total_amount, pkg.currency)} strong />
      </div>
      <div className={styles.foot}>
        <StatusPill tone={pkg.remaining_sessions > 0 ? 'info' : 'quiet'}>{remainingLine(pkg.remaining_sessions)}</StatusPill>
        {canBook && <Button kind="primary" size="sm" iconEnd="chevron-right" href={planBookHref(pkg)}>Book a session</Button>}
      </div>
    </article>
  );
}

/** What a plan's pill says (story 8.2; H95's suggestion for a used-up plan). */
export const PLAN_STATE_TEXT = { expired: 'Expired', used: 'All sessions used' };

function PlanPurchaseCard({ pkg }) {
  const who = pkg.psychologist;
  const state = planState(pkg);
  const valid = planValidLine(pkg);
  return (
    <article className={styles.card} data-package-card="" data-plan-purchase={state}>
      <div className={styles.head}>
        {who ? <Avatar name={nameOf(who)} src={normalizeImageUrl(therapistPhoto(who)) || undefined} size={48} decorative /> : null}
        <div className={styles.headText}>
          <p className={styles.name}>{pkg.plan_name || 'Plan'}</p>
          {who ? <p className={styles.sub}>{nameOf(who)}</p> : null}
          {state === 'expired' ? null : (valid ? <p className={styles.sub}>{valid}</p> : null)}
        </div>
      </div>
      <div className={styles.rule} />
      <div className={styles.facts}>
        <PriceRow label="Purchased:" value={purchasedDay(pkg.purchased_at)} />
        <PriceRow label="Total Amount:" value={formatCurrency(pkg.total_amount, pkg.currency)} strong />
      </div>
      <div className={styles.foot}>
        {state === 'active' ? (
          <>
            <StatusPill tone="info">{planSessionsLine(pkg)}</StatusPill>
            <Button kind="primary" size="sm" iconEnd="chevron-right" href={planBookHref(pkg)}>Book a session</Button>
          </>
        ) : (
          <StatusPill tone="quiet">{PLAN_STATE_TEXT[state]}</StatusPill>
        )}
      </div>
    </article>
  );
}

export default function Packages() {
  const read = useApi(clientReads.packages);
  const [page, setPage] = useState(1);
  const all = packagesOf(read.data);
  const { state, retry } = listState(read, (d) => packagesOf(d).length === 0);
  const pages = Math.ceil(all.length / PER_PAGE);
  const shown = all.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  return (
    <Subpage title="My Packages" name="packages">
      <StateBlock
        state={state}
        busyLabel="Loading your packages"
        skeleton={<ListSkeleton count={2} photo />}
        empty={{
          icon: 'file-06',
          title: 'No packages purchased yet',
          text: 'You can browse therapists and purchase packages from the therapist list.',
          action: { label: 'Browse Therapists', href: '/book-malayali-psychologists', kind: 'primary' },
        }}
        onRetry={retry}
      >
        <div className={shell.list}>
          {shown.map((pkg) => (isPlanPurchase(pkg) ? <PlanPurchaseCard key={pkg.id} pkg={pkg} /> : <PackageCard key={pkg.id} pkg={pkg} />))}
        </div>
        <Pager page={page} pages={pages} onPage={setPage} />
      </StateBlock>
    </Subpage>
  );
}
