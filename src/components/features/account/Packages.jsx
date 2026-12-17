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
 *             Purchased (India's day), Total Amount, and how many are left
 *
 * A plan bought on /pricing (story 8.2) has no therapist and no catalogue package yet:
 * its card shows the plan's name as the package and today's counts (8.2-F adds the rest).
 */

import { useState } from 'react';
import { useApi } from '@/lib/api/useApi';
import { clientReads } from '@/lib/api/client';
import { StateBlock } from '@/components/composites/StateBlock';
import { PriceRow } from '@/components/composites/Bill';
import { Avatar } from '@/components/primitives/Avatar';
import { StatusPill } from '@/components/primitives/StatusPill';
import { formatCurrency } from '@/lib/format';
import { normalizeImageUrl } from '@/lib/urlNormalizer';
import { ListSkeleton, Pager, Subpage, listState } from './Subpage';
import { nameOf } from './shared';
import { packagesOf, purchasedDay, remainingLine } from './subpageData';
import shell from './account.module.css';
import styles from './subpages.module.css';

const PER_PAGE = 5;

function PackageCard({ pkg }) {
  const who = pkg.psychologist;
  const name = nameOf(who);
  const packageName = pkg.package?.name || pkg.plan_name;
  return (
    <article className={styles.card} data-package-card="">
      {who || packageName ? (
        <div className={styles.head}>
          {who ? <Avatar name={name} src={who.cover_image_url ? normalizeImageUrl(who.cover_image_url) : undefined} size={48} decorative /> : null}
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
          {shown.map((pkg) => <PackageCard key={pkg.id} pkg={pkg} />)}
        </div>
        <Pager page={page} pages={pages} onPage={setPage} />
      </StateBlock>
    </Subpage>
  );
}
