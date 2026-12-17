'use client';

/**
 * The account sub-pages' shared parts (story 5.1): Personal details, Packages,
 * Receipts and Reports. No Figma frame draws these four (03-account §1), so they sit
 * on the account chassis of the nearest frames, Payments (8074:13442) and My sessions
 * (8064:26300): account.module.css's page, column, title and body, their cards in
 * Payments' card look (subpages.module.css).
 *
 *   <Subpage title="Payment Receipts" name="receipts">…</Subpage>
 *     the dec12 root (overlays and toasts portal inside it, so they take its roles),
 *     the page's one h1, the body column and the page's ToastRegion. On phones the
 *     segment layout's BackBar (AccountFrame) is the way back, as before.
 *
 *   const { state, retry } = listState(useApi(clientReads.packages), (d) => packagesOf(d).length === 0);
 *     StateBlock's state for a list read; while Try again runs the skeleton is back,
 *     and a failed read is 'error', never 'empty'.
 *
 *   <Pager page={2} pages={4} onPage={setPage} />
 *     today's five-a-page paging (the old wheel pager's chevrons and numbers).
 */

import { useRef } from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';
import { stateOf } from '@/components/composites/StateBlock';
import { IconButton } from '@/components/primitives/IconButton';
import { Skeleton } from '@/components/primitives/Skeleton';
import { ToastRegion } from '@/components/primitives/Toast';
import shell from './account.module.css';
import styles from './subpages.module.css';

export function Subpage({ title, name, children }) {
  const rootRef = useRef(null);
  const marker = { [`data-${name}`]: '' };
  return (
    <UNSAFE_PortalProvider getContainer={() => rootRef.current}>
      <div className={shell.page} data-k-skin="dec12" data-subpage="" {...marker} ref={rootRef}>
        <div className={shell.shell}>
          <div className={`${shell.title} ${styles.title}`}><h1 className={shell.h1}>{title}</h1></div>
          <div className={shell.body}>{children}</div>
        </div>
        <ToastRegion />
      </div>
    </UNSAFE_PortalProvider>
  );
}

/**
 * A list read's state for StateBlock. SWR keeps the last error while Try again runs,
 * so a read that is being retried with nothing to show is 'loading' (its skeleton),
 * and an error with nothing to show is always 'error'.
 */
export function listState({ data, error, isLoading, isValidating, mutate }, isEmpty) {
  const retrying = Boolean(isValidating) && data == null;
  const state = stateOf({ data, error: retrying ? null : error, isLoading: isLoading || retrying }, (d) => d == null || isEmpty(d));
  return { state, retry: () => { mutate(); } };
}

/** The page numbers shown: at most `visible`, the current one kept in the middle. */
export function pageWindow(page, pages, visible = 7) {
  const count = Math.min(visible, pages);
  let start = Math.max(1, page - Math.floor(count / 2));
  start = Math.min(start, pages - count + 1);
  return Array.from({ length: count }, (_, i) => start + i);
}

export function Pager({ page, pages, onPage }) {
  if (pages <= 1) return null;
  const go = (n) => {
    onPage(n);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  return (
    <nav className={styles.pager} aria-label="Pages">
      <IconButton icon="chevron-left" size="sm" aria-label="Previous page" isDisabled={page <= 1} onPress={() => go(page - 1)} />
      <span className={styles.pages}>
        {pageWindow(page, pages).map((n) => (
          <button
            key={n}
            type="button"
            className={styles.pageButton}
            aria-label={`Page ${n}`}
            aria-current={n === page ? 'page' : undefined}
            onClick={() => (n === page ? null : go(n))}
          >
            {n}
          </button>
        ))}
      </span>
      <IconButton icon="chevron-right" size="sm" aria-label="Next page" isDisabled={page >= pages} onPress={() => go(page + 1)} />
    </nav>
  );
}

/**
 * The skeleton of a sub-page's list, in its rows' shape: `count` cards, each with a
 * round photo when the rows have one, three lines and the action's bar.
 */
export function ListSkeleton({ count = 2, photo = false }) {
  return (
    <div className={shell.list}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={styles.skeletonCard}>
          <div className={styles.skeletonHead}>
            {photo ? <Skeleton shape="circle" size={48} /> : null}
            <div className={styles.skeletonLines}>
              <Skeleton shape="line" width="60%" />
              <Skeleton shape="line" width="40%" />
            </div>
          </div>
          <Skeleton shape="line" width="80%" />
          <Skeleton shape="block" height={36} />
        </div>
      ))}
    </div>
  );
}
