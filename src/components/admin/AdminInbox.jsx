'use client';

/**
 * The bell inbox (admin redesign S1.5): a popover under the top bar's bell
 * listing safety alerts, refund requests, reschedule requests and new leads
 * from GET /admin/inbox.
 *
 * It follows BoardUI's Notification Center block
 * (src/components/board/application/notification-center) in look: the same
 * panel, header with "Mark all read", status-tinted icons, unread dot and
 * empty state. The block itself keeps its read state inside and has no
 * callbacks for "Mark all read" or a row press, so it cannot write to the
 * backend; this composes the same pieces instead.
 *
 * Requests (the admin API allows 100 per 15 minutes per person):
 * - GET /admin/inbox when the bell opens, reused for 30 seconds after that.
 *   Never polled; the bell's badge comes from the nav counts.
 * - POST /admin/inbox/seen when an item is opened (if unseen) or on "Mark all
 *   read", then onSeen() so the shell refreshes its counts.
 * - Until migration 0038 is applied the POST answers 503. Read state then
 *   stays in this component for the session, and no more POSTs are sent.
 *
 * Render it inside BoardRoot, which hosts React Aria's overlays.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Dialog, Popover } from 'react-aria-components';
import {
  RiAlarmWarningLine,
  RiCalendarScheduleLine,
  RiErrorWarningLine,
  RiNotificationOffLine,
  RiRefund2Line,
  RiUserAddLine,
  RiUserSettingsLine,
} from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Skeleton } from '@/components/board/base/skeleton/skeleton';
import { adminApi } from '@/lib/api/staff';
import { applySeen, isSeenUnavailable, relativeTime } from '@/lib/admin/inbox';
import { cx } from '@/lib/board/cx';

export const INBOX_REUSE_MS = 30_000;

const TYPE_META = {
  safety: {
    label: 'Safety alert',
    icon: RiAlarmWarningLine,
    tone: 'bg-notification-error-background text-notification-error-foreground',
  },
  refund: {
    label: 'Refund request',
    icon: RiRefund2Line,
    tone: 'bg-notification-information-background text-notification-information-foreground',
  },
  reschedule: {
    label: 'Reschedule request',
    icon: RiCalendarScheduleLine,
    tone: 'bg-notification-information-background text-notification-information-foreground',
  },
  lead: {
    label: 'New lead',
    icon: RiUserAddLine,
    tone: 'bg-notification-success-background text-notification-success-foreground',
  },
  profile: {
    label: 'Profile change',
    icon: RiUserSettingsLine,
    tone: 'bg-notification-information-background text-notification-information-foreground',
  },
};
const FALLBACK_META = { label: 'Update', icon: RiAlarmWarningLine, tone: 'bg-background-tertiary-default text-text-secondary' };

export default function AdminInbox({ isOpen, onOpenChange, triggerRef, onSeen }) {
  const router = useRouter();
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('idle'); // idle | loading | ready | error
  const [localSeen, setLocalSeen] = useState(() => new Set());
  const loadedAtRef = useRef(0);
  const requestRef = useRef(0);
  // Set after the first 503: read state is local only from then on.
  const seenOfflineRef = useRef(false);

  const load = useCallback(async () => {
    const id = ++requestRef.current;
    setStatus('loading');
    try {
      const res = await adminApi.getInbox();
      if (id !== requestRef.current) return;
      setItems(Array.isArray(res?.data?.items) ? res.data.items : []);
      loadedAtRef.current = Date.now();
      setStatus('ready');
    } catch {
      if (id === requestRef.current) setStatus('error');
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    if (Date.now() - loadedAtRef.current < INBOX_REUSE_MS) return;
    load();
  }, [isOpen, load]);

  const { list, unread } = applySeen(items, localSeen);

  const sendSeen = useCallback(async (body) => {
    if (seenOfflineRef.current) return;
    try {
      await adminApi.markInboxSeen(body);
      onSeen?.();
    } catch (error) {
      // 503: no read-state table yet. Anything else: the local state still
      // shows it read; the next load brings the server's view back.
      if (isSeenUnavailable(error)) seenOfflineRef.current = true;
    }
  }, [onSeen]);

  const markKeysSeen = (keys) => {
    setLocalSeen((current) => {
      const next = new Set(current);
      keys.forEach((key) => next.add(key));
      return next;
    });
  };

  const openItem = (item) => {
    if (!item.seen) {
      markKeysSeen([item.key]);
      sendSeen({ keys: [item.key] });
    }
    onOpenChange(false);
    if (item.href) router.push(item.href);
  };

  const markAllRead = () => {
    const keys = list.filter((item) => !item.seen).map((item) => item.key);
    if (keys.length === 0) return;
    markKeysSeen(keys);
    sendSeen({ all: true });
  };

  return (
    <Popover
      triggerRef={triggerRef}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      placement="bottom end"
      offset={8}
      className="w-[min(400px,calc(100vw-24px))] outline-none"
    >
      <Dialog aria-label="Inbox" className="outline-none">
        <section className="flex w-full flex-col overflow-hidden rounded-3xl border border-border-button-default bg-notification-center-background shadow-dropdown">
          <div className="flex items-start justify-between gap-4 p-4 pb-2">
            <div className="flex min-w-0 flex-col gap-0.5">
              <h2 className="text-title-3-medium text-text-primary">Inbox</h2>
              <p className="text-body-regular text-text-secondary">
                {status === 'ready' ? (unread === 0 ? 'No unread items' : `${unread} unread`) : 'Last 30 days'}
              </p>
            </div>
            <Button variant="ghost" size="small" onClick={markAllRead} disabled={status !== 'ready' || unread === 0}>
              Mark all read
            </Button>
          </div>

          <div className="p-1.5 pt-0">
            <div className="max-h-[min(516px,70vh)] overflow-y-auto overscroll-contain rounded-2xl bg-background-secondary-default p-2">
              {status === 'error' ? (
                <InboxMessage icon={RiErrorWarningLine} title="Couldn’t load the inbox." role="alert">
                  <Button variant="secondary" size="small" onClick={load} className="mt-2">Try again</Button>
                </InboxMessage>
              ) : status !== 'ready' ? (
                <InboxSkeleton />
              ) : list.length === 0 ? (
                <InboxMessage icon={RiNotificationOffLine} title="You’re all caught up.">
                  <p className="max-w-64 text-body-regular text-text-secondary">
                    Safety alerts, refund and reschedule requests and new leads appear here.
                  </p>
                </InboxMessage>
              ) : (
                <ul aria-label="Inbox items" className="flex flex-col gap-2">
                  {list.map((item) => (
                    <li key={item.key}>
                      <InboxRow item={item} onOpen={() => openItem(item)} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </Dialog>
    </Popover>
  );
}

function InboxRow({ item, onOpen }) {
  const meta = TYPE_META[item.type] || FALLBACK_META;
  const Icon = meta.icon;
  const unread = !item.seen;
  const when = relativeTime(item.createdAt);
  return (
    <button
      type="button"
      onClick={onOpen}
      data-unread={unread || undefined}
      aria-label={`${unread ? 'Unread. ' : ''}${meta.label}: ${item.title}`}
      className={cx(
        'flex w-full cursor-pointer gap-3 rounded-notification-card bg-background-primary-default px-3 py-3 text-left outline-none',
        'transition-colors duration-150 hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring',
      )}
    >
      <span className={cx('flex size-10 shrink-0 items-center justify-center rounded-full', meta.tone)}>
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-start justify-between gap-3">
          <span className={cx('min-w-0 truncate', unread ? 'text-body-medium text-text-primary' : 'text-body-regular text-text-secondary')}>
            {item.title}
          </span>
          <span className="flex shrink-0 items-center gap-2">
            {when && (
              <time dateTime={item.createdAt} className="whitespace-nowrap text-caption-1-medium text-text-tertiary">{when}</time>
            )}
            {unread && <span aria-hidden className="size-2 rounded-full bg-accent-500" />}
          </span>
        </span>
        {item.subtitle && <span className="truncate text-body-regular text-text-secondary">{item.subtitle}</span>}
      </span>
    </button>
  );
}

function InboxMessage({ icon: Icon, title, role, children }) {
  return (
    <div role={role} className="flex min-h-56 flex-col items-center justify-center gap-2 rounded-2xl bg-background-primary-default px-6 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-background-secondary-default text-foreground-icon-secondary">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="text-body-medium text-text-primary">{title}</p>
      {children}
    </div>
  );
}

function InboxSkeleton() {
  return (
    <div role="status" aria-label="Loading inbox" className="flex flex-col gap-2">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex gap-3 rounded-notification-card bg-background-primary-default px-3 py-3">
          <Skeleton shape="circle" className="size-10" />
          <div className="flex flex-1 flex-col gap-2 pt-1">
            <Skeleton shape="text" className="h-3.5 w-3/5" />
            <Skeleton shape="text" className="h-3 w-4/5" />
          </div>
        </div>
      ))}
    </div>
  );
}
