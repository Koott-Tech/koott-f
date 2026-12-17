'use client';

import clsx from 'clsx';
import { Button } from '@/components/primitives/Button';
import { Icon } from '@/components/primitives/Icon';
import { Skeleton } from '@/components/primitives/Skeleton';
import { whatsappUrl } from '@/lib/contact';
import styles from './StateBlock.module.css';

export const STATES = ['loading', 'empty', 'error', 'ready'];

/** The error line (EXPERIENCE › State patterns). */
export const ERROR_TEXT = "We couldn't load this. Try again, or chat with us.";

/**
 * Which of the four states a read is in, from a useApi / SWR answer.
 *
 *   const { data, error, isLoading, mutate } = useApi(clientApi.sessions.list);
 *   <StateBlock state={stateOf({ data, error, isLoading })} onRetry={() => mutate()} …>
 *
 * Error wins over stale data only when there is no data to show; empty is the
 * `isEmpty(data)` test (default: an empty array, or no data).
 */
export function stateOf({ data, error, isLoading }, isEmpty = (d) => d == null || (Array.isArray(d) && d.length === 0)) {
  if (error && data == null) return 'error';
  if (isLoading && data == null) return 'loading';
  if (isEmpty(data)) return 'empty';
  return 'ready';
}

function DefaultSkeleton() {
  return (
    <div className={styles.skeletonCard}>
      <Skeleton shape="line" width="60%" />
      <Skeleton shape="line" />
      <Skeleton shape="line" width="80%" />
    </div>
  );
}

/**
 * The four states of every surface that loads data (story 1.3; UX-12, EX-12).
 *
 *   <StateBlock
 *     state={state}                                   'loading' | 'empty' | 'error' | 'ready'
 *     skeleton={<SessionCardSkeleton count={3} />}    loading: skeletons in the content's shape
 *     empty={{ icon: 'calendar', text: 'No sessions yet.', action: { label: 'Book a session', href: '/book-malayali-psychologists' } }}
 *     onRetry={() => mutate()}                        error: Try again re-runs the load (no reload)
 *   >
 *     {sessions.map(…)}                               ready
 *   </StateBlock>
 *
 * Error always shows Try again and Chat with us (WhatsApp, from lib/contact).
 * Error is never shown as empty.
 *
 * The empty state also takes, all optional (story 4.2, for a full-screen outcome
 * that is not a load, such as /auth/callback's failure): `title` (a line above the
 * text), `note` (a quieter line under it) and `tone: 'error'` (the error mark, and
 * the text announced as an alert).
 */
export function StateBlock({ state, skeleton, empty, onRetry, busyLabel = 'Loading', className, children }) {
  if (!STATES.includes(state)) throw new Error(`StateBlock: state must be one of ${STATES.join(', ')}`);

  if (state === 'ready') return <>{children}</>;

  if (state === 'loading') {
    return (
      <div className={clsx(styles.loading, className)} aria-busy="true" data-state="loading">
        <span className={styles.srOnly} role="status">{busyLabel}</span>
        {skeleton ?? <DefaultSkeleton />}
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className={clsx(styles.block, className)} data-state="error">
        <span className={clsx(styles.mark, styles.markError)}>
          <Icon name="alert-circle" size={24} tone="current" />
        </span>
        <p className={styles.text} role="alert">{ERROR_TEXT}</p>
        <div className={styles.actions}>
          <Button kind="secondary" iconStart="refresh-cw-01" onPress={onRetry} isDisabled={!onRetry}>
            Try again
          </Button>
          <Button kind="quiet" iconStart="message-circle-01" href={whatsappUrl()} target="_blank" rel="noopener noreferrer">
            Chat with us
          </Button>
        </div>
      </div>
    );
  }

  const { icon = 'search-md', text, action, title, note, tone } = empty || {};
  if (!text) throw new Error('StateBlock: the empty state needs empty.text (one line, for visitors)');
  const isError = tone === 'error';
  return (
    <div className={clsx(styles.block, className)} data-state="empty" data-tone={isError ? 'error' : undefined}>
      <span className={clsx(styles.mark, isError && styles.markError)}>
        <Icon name={icon} size={24} tone="current" />
      </span>
      {title ? <p className={styles.title}>{title}</p> : null}
      <p className={styles.text} role={isError ? 'alert' : 'status'}>{text}</p>
      {note ? <p className={styles.note}>{note}</p> : null}
      {action ? (
        <div className={styles.actions}>
          <Button kind={action.kind || 'secondary'} href={action.href} onPress={action.onPress} iconStart={action.icon}>
            {action.label}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export default StateBlock;
