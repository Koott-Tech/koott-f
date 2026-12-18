'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Avatar, AVATAR_SIZES } from '@/components/primitives/Avatar';
import { Button, BUTTON_KINDS, BUTTON_SIZES } from '@/components/primitives/Button';
import { Chip, ChipGroup } from '@/components/primitives/Chip';
import { Icon, ICON_NAMES } from '@/components/primitives/Icon';
import { IconButton } from '@/components/primitives/IconButton';
import { Segment, Segmented, SegmentedList } from '@/components/primitives/Segmented';
import { Skeleton } from '@/components/primitives/Skeleton';
import { Spinner } from '@/components/primitives/Spinner';
import { Stars } from '@/components/primitives/Stars';
import { StatusPill, STATUS_TONES } from '@/components/primitives/StatusPill';
import { Tab, TabList, TabPanel, Tabs } from '@/components/primitives/Tabs';
import { ToastBody, ToastRegion, showToast } from '@/components/primitives/Toast';
import { StateBlock } from '@/components/composites/StateBlock';
import { FormsKit } from './FormsKit';
import { SiteFrameKit } from './SiteFrameKit';
import { ReferenceKit } from './ReferenceKit';
import { ListingKit } from './ListingKit';
import { Dec12Kit } from './Dec12Kit';
import { BookingKit } from './BookingKit';
import { AccountKit } from './AccountKit';
import { HubPartsKit } from './HubPartsKit';
import { ServicePageKit } from './ServicePageKit';
import { ContentKit } from './ContentKit';
import { BlogKit } from './BlogKit';
import { EventsKit } from './EventsKit';
import { Labelled, Section } from './KitLayout';
import styles from './kit.module.css';

const KIND_LABEL = { primary: 'Primary', secondary: 'Secondary', quiet: 'Quiet', ghost: 'Ghost', danger: 'Danger', book: 'Book' };
const KIND_TEXT = { primary: 'Book a session', secondary: 'Log in', quiet: 'View all', ghost: 'See all', danger: 'Cancel booking', book: 'Book' };
const SIZE_LABEL = { lg: 'lg 48', md: 'md 40', sm: 'sm 32' };
const STATE_ROWS = ['default', 'hover', 'pressed', 'focus', 'disabled', 'loading'];
const PILL_TEXT = { success: 'Paid', error: 'Cancelled', warning: 'Payment pending', info: 'Upcoming', offer: '20% off', quiet: 'Cancelled' };
const SESSIONS = [
  { id: 's1', who: 'Irene Cherian', when: 'Thu 10 Dec, 7:30 pm', status: 'Upcoming' },
  { id: 's2', who: 'Anu Joseph', when: 'Mon 7 Dec, 6:00 pm', status: 'Done' },
  { id: 's3', who: 'Rahul Varma', when: 'Fri 4 Dec, 8:00 pm', status: 'Done' },
];

/** How long the fake loader takes to answer. */
const FAKE_DELAY = 400;

/**
 * The fake loader behind the StateBlock demo: each run shows loading, then
 * answers as the switch says (or stays loading). `load` is what Try again calls.
 */
function useFakeLoader() {
  const [mode, setModeState] = useState('ready');
  const [state, setState] = useState('loading');
  const [runs, setRuns] = useState(1);
  const timer = useRef(null);
  const answer = useCallback((m) => {
    clearTimeout(timer.current);
    if (m !== 'loading') timer.current = setTimeout(() => setState(m), FAKE_DELAY);
  }, []);
  useEffect(() => {
    answer('ready'); // the first run, started on mount
    return () => clearTimeout(timer.current);
  }, [answer]);
  const load = useCallback((m) => {
    setRuns((n) => n + 1);
    setState('loading');
    answer(m);
  }, [answer]);
  const setMode = (m) => {
    setModeState(m);
    load(m);
  };
  return { mode, setMode, state, runs, retry: () => load(mode) };
}

function StateDemo() {
  const { mode, setMode, state, runs, retry } = useFakeLoader();
  return (
    <div className={styles.stack}>
      <ChipGroup
        aria-label="Fake loader answers with"
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[mode]}
        onSelectionChange={(keys) => setMode([...keys][0])}
      >
        <Chip id="loading">Loading</Chip>
        <Chip id="empty">Empty</Chip>
        <Chip id="error">Error</Chip>
        <Chip id="ready">Ready</Chip>
      </ChipGroup>
      <p className={styles.note} data-testid="loader-runs">Loader runs: {runs}</p>
      <div className={styles.demoList} data-testid="state-demo" data-state={state}>
        <StateBlock
          state={state}
          onRetry={retry}
          skeleton={SESSIONS.map((s) => (
            <div key={s.id} className={styles.sessionRow}>
              <Skeleton shape="circle" size={44} />
              <div className={styles.grow}>
                <Skeleton shape="line" width="50%" />
                <Skeleton shape="line" width="70%" className={styles.gapTop} />
              </div>
            </div>
          ))}
          empty={{ icon: 'calendar', text: 'No sessions yet.', action: { label: 'Book a session', href: '/book-malayali-psychologists' } }}
        >
          <ul className={styles.list} aria-label="Sessions">
            {SESSIONS.map((s) => (
              <li key={s.id} className={styles.sessionRow}>
                <Avatar name={s.who} size={44} decorative />
                <div className={styles.grow}>
                  <p className={styles.who}>{s.who}</p>
                  <p className={styles.when}>{s.when}</p>
                </div>
                <StatusPill tone={s.status === 'Upcoming' ? 'info' : 'success'}>{s.status}</StatusPill>
              </li>
            ))}
          </ul>
        </StateBlock>
      </div>
    </div>
  );
}

function LoadingWidthDemo() {
  const [loading, setLoading] = useState(false);
  const [presses, setPresses] = useState(0);
  return (
    <Labelled label="Loading keeps the width">
      <Button data-testid="width-demo" loading={loading} onPress={() => setPresses((n) => n + 1)}>
        Pay ₹1,499
      </Button>
      <Chip isSelected={loading} onChange={setLoading}>Loading</Chip>
      <span className={styles.note} data-testid="width-demo-presses">Pressed {presses} times</span>
    </Labelled>
  );
}

export default function KitPage() {
  return (
    <>
    <main className={styles.kit} id="kit">
      <header className={styles.head}>
        <h1 className={styles.h1}>Kit</h1>
        <p className={styles.lede}>
          The design system&rsquo;s action, display, state, form, sheet and accordion parts, in every state, and the site frame. Built on tokens and react-aria-components.
        </p>
      </header>

      <Section id="buttons" title="Button" note="Kinds × sizes, then each kind's states. Hover, pressed and focus are drawn here; on a real page they come from the pointer and keyboard.">
        {BUTTON_KINDS.map((kind) => (
          <div key={kind} className={styles.stack}>
            <h3 className={styles.h3}>{KIND_LABEL[kind]}</h3>
            <Labelled label="Sizes">
              {BUTTON_SIZES.map((size) => (
                <Button key={size} kind={kind} size={size} iconStart={kind === 'book' ? undefined : 'calendar'}>
                  {KIND_TEXT[kind]} · {SIZE_LABEL[size]}
                </Button>
              ))}
            </Labelled>
            <Labelled label="States">
              {STATE_ROWS.map((state) => (
                <div key={state} className={styles.stateCell}>
                  <Button
                    kind={kind}
                    previewState={['hover', 'pressed', 'focus'].includes(state) ? state : undefined}
                    isDisabled={state === 'disabled'}
                    loading={state === 'loading'}
                  >
                    {KIND_TEXT[kind]}
                  </Button>
                  <span className={styles.cap}>{state}</span>
                </div>
              ))}
            </Labelled>
          </div>
        ))}
        <LoadingWidthDemo />
      </Section>

      <Section id="icon-button" title="IconButton" note="Always named. 40 or 36; the hit area is at least 44.">
        <Labelled label="Quiet">
          <IconButton icon="arrow-left" aria-label="Back" />
          <IconButton icon="share-07" aria-label="Share" size="sm" />
          <IconButton icon="heart" aria-label="Save" previewState="pressed" />
          <IconButton icon="x-close" aria-label="Close" previewState="focus" />
          <IconButton icon="plus" aria-label="Add" isDisabled />
          <IconButton icon="refresh-cw-01" aria-label="Refreshing" loading />
        </Labelled>
        <div className={styles.dark}>
          <Labelled label="Glass, on dark">
            <IconButton icon="play" aria-label="Play intro" tone="glass" />
            <IconButton icon="x-close" aria-label="Close viewer" tone="glass" size="sm" />
          </Labelled>
        </div>
      </Section>

      <Section id="icon" title="Icon" note="Untitled UI Line (@untitledui/icons). Sizes 16, 20, 24; colours from icon roles; decorative icons are hidden from screen readers.">
        <div className={styles.iconGrid}>
          {ICON_NAMES.map((name) => (
            <div key={name} className={styles.iconCell}>
              <div className={styles.row}>
                <Icon name={name} size={16} />
                <Icon name={name} size={20} />
                <Icon name={name} size={24} />
              </div>
              <span className={styles.cap}>{name}</span>
            </div>
          ))}
        </div>
        <Labelled label="Tones">
          <Icon name="shield-tick" size={24} tone="default" label="Default" />
          <Icon name="shield-tick" size={24} tone="muted" label="Muted" />
          <Icon name="shield-tick" size={24} tone="brand" label="Brand" />
          <span className={styles.brandChip}><Icon name="shield-tick" size={24} tone="on-brand" label="On brand" /></span>
        </Labelled>
      </Section>

      <Section id="chip" title="Chip and ChipGroup" note="One Tab stop per group; arrow keys move between chips. Selected adds a check and SemiBold (CX-2).">
        <ChipGroup aria-label="Concern (single)" selectionMode="single" defaultSelectedKeys={['any']}>
          <Chip id="any">Any</Chip>
          <Chip id="anxiety">Anxiety</Chip>
          <Chip id="stress">Stress</Chip>
          <Chip id="relationships">Relationships</Chip>
          <Chip id="more" quiet icon="filter-lines">More</Chip>
        </ChipGroup>
        <ChipGroup aria-label="Language (multiple)" selectionMode="multiple" defaultSelectedKeys={['ml', 'en']}>
          <Chip id="ml" icon="translate-01">Malayalam</Chip>
          <Chip id="en">English</Chip>
          <Chip id="hi">Hindi</Chip>
          <Chip id="ta" isDisabled>Tamil</Chip>
        </ChipGroup>
        <Labelled label="States">
          <Chip>Default</Chip>
          <Chip previewState="hover">Hover</Chip>
          <Chip previewState="pressed">Pressed</Chip>
          <Chip previewState="focus">Focus</Chip>
          <Chip defaultSelected>Selected</Chip>
          <Chip isDisabled>Disabled</Chip>
        </Labelled>
      </Section>

      <Section id="status-pill" title="StatusPill" note="Words carry the meaning; colour repeats it.">
        <div className={styles.row}>
          {STATUS_TONES.map((tone) => (
            <StatusPill key={tone} tone={tone}>{PILL_TEXT[tone]}</StatusPill>
          ))}
          <StatusPill tone="success" icon="check-circle">Done</StatusPill>
        </div>
      </Section>

      <Section id="avatar" title="Avatar" note="24 to 64; a quiet ring from 44 up.">
        <div className={styles.row}>
          {AVATAR_SIZES.map((size) => (
            <Avatar key={size} name="Asha Menon" size={size} />
          ))}
        </div>
      </Section>

      <Section id="stars" title="Stars" note="Display (14) always shows the number. Input (22, 32) is a radio group.">
        <Labelled label="Display">
          <Stars value={4.9} />
          <Stars value={4} />
          <Stars value={3} />
        </Labelled>
        <Labelled label="Input, 32">
          <Stars input label="Rate your session" defaultValue={4} />
        </Labelled>
        <Labelled label="Input, 22">
          <Stars input label="Rate your therapist" size={22} />
        </Labelled>
      </Section>

      <Section id="tabs" title="Tabs" note="Arrow keys move between tabs.">
        <Tabs defaultSelectedKey="about">
          <TabList aria-label="Therapist">
            <Tab id="about">About</Tab>
            <Tab id="reviews">Reviews</Tab>
            <Tab id="faq">FAQ</Tab>
            <Tab id="soon" isDisabled>Articles</Tab>
          </TabList>
          <TabPanel id="about"><p className={styles.body}>Fifteen years helping adults with anxiety and low mood.</p></TabPanel>
          <TabPanel id="reviews"><p className={styles.body}>&ldquo;Kind from the start.&rdquo;</p></TabPanel>
          <TabPanel id="faq"><p className={styles.body}>Sessions are 50 minutes, online.</p></TabPanel>
        </Tabs>
      </Section>

      <Section id="segmented" title="Segmented">
        <Segmented defaultSelectedKey="upcoming">
          <SegmentedList aria-label="Sessions">
            <Segment id="upcoming">Upcoming</Segment>
            <Segment id="past">Past</Segment>
            <Segment id="cancelled">Cancelled</Segment>
          </SegmentedList>
          <TabPanel id="upcoming"><p className={styles.body}>Two upcoming sessions.</p></TabPanel>
          <TabPanel id="past"><p className={styles.body}>Five past sessions.</p></TabPanel>
          <TabPanel id="cancelled"><p className={styles.body}>No cancelled sessions.</p></TabPanel>
        </Segmented>
      </Section>

      <Section id="skeleton" title="Skeleton" note="Shaped like the content; a slow pulse, still under reduced motion.">
        <div className={styles.skeletonCard} data-testid="skeleton-demo">
          <div className={styles.sessionRow}>
            <Skeleton shape="circle" size={44} />
            <div className={styles.grow}>
              <Skeleton shape="line" width="40%" />
              <Skeleton shape="line" width="65%" className={styles.gapTop} />
            </div>
          </div>
          <Skeleton shape="block" height={96} />
          <Skeleton shape="pill" />
        </div>
      </Section>

      <Section id="spinner" title="Spinner" note="Only inside a pressed button, or while a payment is confirmed.">
        <div className={styles.row}>
          <Spinner size={16} />
          <Spinner size={20} />
          <Spinner size={24} label="Confirming your payment" />
        </div>
      </Section>

      <Section id="toast" title="Toast" note="Confirmations only, 4 seconds, bottom centre.">
        <ToastBody text="Moved to Thu, 7:30 pm" />
        <div className={styles.row}>
          <Button kind="secondary" iconStart="share-07" onPress={() => showToast('Link copied', { icon: 'share-07' })}>
            Show a toast
          </Button>
        </div>
      </Section>

      <Section id="state-block" title="StateBlock" note="Every surface that loads data: loading, empty, error, ready. The switch sets what the fake loader answers; Try again runs it again in place.">
        <StateDemo />
      </Section>

      <FormsKit />

      <SiteFrameKit />

      <Dec12Kit />

      <ToastRegion />
    </main>
    <ReferenceKit />
    <ListingKit />
    <BookingKit />
    <AccountKit />
    <ServicePageKit />
    <HubPartsKit />
    <ContentKit />
    <BlogKit />
    <EventsKit />
    </>
  );
}
