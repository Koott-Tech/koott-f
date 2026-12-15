'use client';

import { useLayoutEffect, useRef } from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';
import { Button } from '@/components/primitives/Button';
import { Chip } from '@/components/primitives/Chip';
import { IconButton } from '@/components/primitives/IconButton';
import { Sheet, SheetTrigger } from '@/components/primitives/Sheet';
import { StatusPill } from '@/components/primitives/StatusPill';
import { Labelled, Section } from './KitLayout';
import styles from './kit.module.css';

/* Story 1.6: the 12 Dec tokens. Every token the story adds, by name; the same
   parts twice, once as today and once inside data-k-skin="dec12" (the opt-in
   scope a re-scoped page puts on its root); and the three loops on the motion
   tokens. e2e/journeys/kit.journey.mjs checks it at 390 and 1280. */

/** New primitives (requirement 1). */
export const DEC12_PRIMITIVES = [
  '--k-lime-50', '--k-lime-400', '--k-lime-500', '--k-lime-600', '--k-lime-olive',
  '--k-violet-100', '--k-violet-ink', '--k-forest', '--k-warm-surface', '--k-warm-neutral-100',
  '--k-cream-50', '--k-green-ink', '--k-red-ink', '--k-amber-600-figma', '--k-black-60',
];
/** New roles, the same inside and outside the scope (requirement 2). */
export const DEC12_ROLES = [
  '--color-k-surface-warm', '--color-k-surface-warm-neutral', '--color-k-surface-avatar',
  '--color-k-surface-lime-soft', '--color-k-surface-violet-soft', '--color-k-ring-start',
  '--color-k-ring-end', '--color-k-glass-hero', '--k-gradient-ring',
];
/** Roles the scope gives their 12 Dec value (requirement 2). */
export const DEC12_SCOPED = [
  '--k-gradient-action', '--k-gradient-action-hover', '--k-gradient-action-pressed',
  '--color-k-text-on-brand', '--color-k-icon-on-brand', '--color-k-text-accent', '--color-k-text-brand',
  '--color-k-border-brand', '--color-k-focus-ring', '--color-k-status-success-text', '--color-k-text-error',
  '--color-k-veil', '--color-k-surface-page',
];

const TAGS = ['Anxiety', 'Sleep', 'Stress and burnout', 'Relationships', 'Grief'];

function Swatch({ name }) {
  return (
    <div className={styles.swatch} data-token={name}>
      <span className={styles.swatchChip} style={{ background: `var(${name})` }} />
      <span className={styles.swatchName}>{name}</span>
    </div>
  );
}

/** The glass on heroes: --color-k-glass-hero over a dark band, with its --k-blur-glass-hero blur. */
function GlassSwatch() {
  return (
    <div className={styles.swatch} data-token="--k-blur-glass-hero">
      <span className={styles.glassBand}><span className={styles.glassChip} /></span>
      <span className={styles.swatchName}>--k-blur-glass-hero</span>
    </div>
  );
}

/** The parts, as a page in this look draws them. `skin` sets data-k-skin on the column. */
function Parts({ skin, title }) {
  const column = useRef(null);
  const look = skin ? 'dec12' : 'today';
  const parts = (
    <div className={styles.skinCol} ref={column} data-testid={`skin-${look}`} {...(skin ? { 'data-k-skin': skin } : {})}>
      <h3 className={styles.h3}>{title}</h3>
      <Labelled label="Button">
        <Button data-testid={`skin-${look}-primary`}>Book a session</Button>
        <Button kind="secondary">Log in</Button>
        <Button kind="quiet">View all</Button>
      </Labelled>
      <Labelled label="Primary hover and pressed">
        <Button previewState="hover" data-testid={`skin-${look}-hover`}>Hover</Button>
        <Button previewState="pressed" data-testid={`skin-${look}-pressed`}>Pressed</Button>
      </Labelled>
      <Labelled label="IconButton, Chip selected, StatusPill">
        <IconButton icon="arrow-left" aria-label="Back" />
        <Chip defaultSelected>Anxiety</Chip>
        <StatusPill tone="success">Paid</StatusPill>
        <StatusPill tone="error">Cancelled</StatusPill>
        <StatusPill tone="quiet">Cancelled</StatusPill>
      </Labelled>
      <Labelled label="Roles">
        <div className={styles.swatchGrid}>
          {DEC12_SCOPED.map((name) => <Swatch key={name} name={name} />)}
        </div>
      </Labelled>
      <Labelled label="Sheet scrim">
        <div className={styles.scrimSample} aria-hidden="true">
          <span className={styles.scrimCard} />
          <span className={styles.scrimVeil} data-testid={`skin-${look}-scrim`} />
        </div>
        <SheetTrigger>
          <Button kind="secondary" data-testid={`skin-${look}-open-sheet`}>Open a sheet</Button>
          <Sheet title={skin ? 'A sheet in the 12 Dec look' : "A sheet in today's look"}>
            {({ close }) => <Button size="lg" fullWidth onPress={close}>Done</Button>}
          </Sheet>
        </SheetTrigger>
      </Labelled>
    </div>
  );
  // Overlays portal to <body>, outside the scope: inside it, they portal into the column.
  return skin ? <UNSAFE_PortalProvider getContainer={() => column.current}>{parts}</UNSAFE_PortalProvider> : parts;
}

/** A track of two identical sets that slides by one set: the distance is one set's width. */
function MarqueeSample() {
  const track = useRef(null);
  const set = useRef(null);
  useLayoutEffect(() => {
    if (track.current && set.current) track.current.style.setProperty('--km-marquee-distance', String(set.current.offsetWidth));
  }, []);
  const pills = (key, hidden) => (
    <span key={key} ref={hidden ? undefined : set} className={styles.marqueeSet}>
      {TAGS.map((t) => <span key={t} className={styles.marqueeTag}>{t}</span>)}
    </span>
  );
  return (
    <div className={styles.marqueeRow} aria-hidden="true">
      <div ref={track} className={`km-loop-marquee ${styles.marqueeTrack}`} data-testid="loop-marquee">
        {pills('a', false)}
        {pills('b', true)}
      </div>
    </div>
  );
}

export function Dec12Kit() {
  return (
    <Section
      id="dec12-tokens"
      title="12 Dec tokens"
      note={`The 12 Dec Figma colours and loops (story 1.6). A page takes the 12 Dec values only inside data-k-skin="dec12"; outside it every role keeps today’s value.`}
    >
      <Labelled label="Primitives">
        <div className={styles.swatchGrid} data-testid="dec12-primitives">
          {DEC12_PRIMITIVES.map((name) => <Swatch key={name} name={name} />)}
        </div>
      </Labelled>
      <Labelled label="Roles, the same in both looks">
        <div className={styles.swatchGrid} data-testid="dec12-roles">
          {DEC12_ROLES.map((name) => <Swatch key={name} name={name} />)}
          <GlassSwatch />
        </div>
      </Labelled>

      <div className={styles.compare}>
        <Parts title="Today" />
        <Parts skin="dec12" title="12 Dec (data-k-skin)" />
      </div>

      <Labelled label="Loops on the motion tokens (still under reduced motion)">
        <div className={styles.loopRing} aria-hidden="true">
          <span className={`km-loop-ring ${styles.loopRingTurn}`} data-testid="loop-ring" />
          <span className={styles.loopRingPhoto} />
        </div>
        <MarqueeSample />
        <div className={styles.sheenSample} aria-hidden="true">
          Book now
          <span className={`km-loop-sheen ${styles.sheenBand}`} data-testid="loop-sheen" />
        </div>
      </Labelled>
    </Section>
  );
}
