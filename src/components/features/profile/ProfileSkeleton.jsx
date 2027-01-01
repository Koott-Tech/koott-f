'use client';

/**
 * The therapist profile's skeleton (D11.10): what the sheet a card opens carries
 * (ProfileOpening) until the page is there.
 *
 * Built from the profile's own module (TherapistProfile.module.css), so every
 * part sits where the real one will: the top bar with back and share, the 150 px
 * photo on its ring, name and role, the three tabs, the voice intro, the stats and
 * languages, the first block, and the Book bar (a card beside the page from 1024).
 * When the profile arrives, the skeleton dissolves into it with nothing moving.
 * Its blocks are Figma's loading frame (31 Dec, 10905:9791).
 *
 * `preview`: what the card already knew ({ name, role, photo, thumb, years, price,
 * languages, bookable, nextAt }). It is drawn as the profile draws it, so only
 * what is really unknown is a placeholder. Those pulse on the shared .km-skeleton
 * (still under reduced motion). Back works while it waits; nothing else is
 * interactive, and the sheet answers it (data-opening-back).
 */

import { Fragment } from 'react';
import clsx from 'clsx';
import Image from 'next/image';
import { whenLabel } from '@/lib/nextAvailable';
import { RevealImg } from '@/components/primitives/RevealImg';
import { DEMO_MEDIA_ON } from '@/data/demoProfileMedia';
import { NOT_TAKING } from '@/lib/notBookable';
import { WAVE, initials } from './profileData';
import styles from './TherapistProfile.module.css';

const Bone = ({ w = '100%', h = 14, r = 8, style, className }) => (
  <span className={clsx('km-skeleton', className)} aria-hidden="true"
    style={{ display: 'block', width: w, height: h, borderRadius: r, flex: 'none', background: 'var(--k-neutral-25)', ...style }} />
);

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
const BACK = <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M11.25 13.5 6.75 9l4.5-4.5" {...S} /></svg>;
const SHARE = <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M15.75 9v3.15c0 1.26 0 1.89-.245 2.371a2.25 2.25 0 0 1-.984.984c-.48.245-1.11.245-2.371.245h-6.3c-1.26 0-1.89 0-2.371-.245a2.25 2.25 0 0 1-.984-.984C2.25 14.041 2.25 13.41 2.25 12.15V9M6 5.25l3-3 3 3M9 2.25v9" {...S} /></svg>;

/** One of the profile's own pictures, as is, so the file is the one the profile draws. */
const Pic = ({ width, height, ...rest }) => (
  <Image alt="" width={Math.round(width)} height={Math.round(height)} unoptimized loading="eager" style={{ width, height }} {...rest} />
);

/** Media is only sure while the demo set fills it (data/demoProfileMedia). */
const TABS = ['Overview', 'About', ...(DEMO_MEDIA_ON ? ['Media'] : [])];

/** The Book bar's words, as TherapistProfile writes them. */
function BookBar({ preview }) {
  if (preview && !preview.bookable) return <div className={styles.next}><span className={styles.nextSlot}>{NOT_TAKING}</span></div>;
  return (
    <>
      <div className={styles.next}>
        <span className={styles.nextCap}>Next free</span>
        <span className={styles.nextSlot}>
          {preview?.nextAt ? whenLabel(preview.nextAt) : <Bone w={117} h={16} r={6} style={{ margin: '4px 0 3px' }} />}
        </span>
      </div>
      {preview ? <span className={styles.book}>Book now</span> : <Bone w={140} h={52} r={26} />}
    </>
  );
}

/** With nothing known yet: Figma's grey blocks (10905:9791), tabs to the first list. */
const Blocks = () => (
  <div className={styles.sheet} aria-hidden="true" style={{ padding: '0 var(--pad)' }}>
    <Bone h={46} r={14} />
    <Bone h={60} r={22} style={{ marginTop: 22 }} />
    <Bone h={46} r={14} style={{ marginTop: 20 }} />
    <Bone w={180} h={20} r={7} style={{ marginTop: 40 }} />
    <Bone h={190} r={24} style={{ marginTop: 14 }} />
    <div className={styles.spacer} />
  </div>
);

/** The pictures the sheet draws, which the card fetches ahead so none pops in as it slides. */
export const SHEET_PICTURES = ['/design/profile5/wordmark.webp', '/design/profile3/play-audio.svg', '/design/profile5/hear-tab.svg', '/design/profile5/translate.svg'];

export default function ProfileSkeleton({ preview = null }) {
  const p = preview;
  const stats = p ? [p.years > 0 && [`${p.years}+ yrs`, 'Experience'], p.price > 0 && [`₹${p.price.toLocaleString('en-IN')}`, 'Starts from']].filter(Boolean) : [];

  return (
    <div className={clsx(styles.page, styles.skeleton)} data-k-skin="dec12" data-profile-skeleton=""
      role="status" aria-live="polite" aria-busy="true">
      <span className={styles.srOnly}>Loading profile</span>
      <div className={styles.wrap}>
        <div className={styles.bar}>
          <button type="button" className={clsx(styles.round, 'km-press')} data-opening-back="" aria-label="Go back">{BACK}</button>
          <span className={styles.round} aria-hidden="true">{SHARE}</span>
        </div>

        <header className={styles.hero} aria-hidden="true">
          <span className={styles.backdrop}>
            <Pic src="/design/profile5/wordmark.webp" width={402} height={222.333} />
          </span>
          <div className={styles.portrait}>
            {p ? (
              <span className={styles.avatar}>
                <span className={styles.ring}>
                  <span className={clsx(styles.ringTurn, 'km-loop-ring')} />
                </span>
                {/* The card's own picture is already here; the profile's, framed the same, fades in over it. */}
                <span className={styles.photo}>
                  {p.thumb && p.thumb !== p.photo && <RevealImg src={p.thumb} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />}
                  {p.photo && <RevealImg src={p.photo} style={{ position: 'relative', width: '100%', height: '100%' }} />}
                  {!p.photo && <span className={styles.initials}>{initials(p.name)}</span>}
                </span>
              </span>
            ) : <Bone w={124} h={124} r={9999} style={{ margin: '18px 0 8px', background: 'var(--k-neutral-0)' }} />}
          </div>
          <div className={styles.intro}>
            {p?.name
              ? <span className={styles.name}>{p.name}</span>
              : <span className={styles.name} style={{ display: 'flex', alignItems: 'flex-start', height: 28 }}><Bone w={160} h={22} /></span>}
            {!p && <span className={styles.role} style={{ display: 'flex', alignItems: 'center', height: 21 }}><Bone w={180} h={16} r={6} /></span>}
            {p?.role && <span className={styles.role}>{p.role}</span>}
          </div>
        </header>

        {!p && <Blocks />}
        {p && <div className={styles.sheet} aria-hidden="true">
          <div className={styles.tabs}>
            {TABS.map((label, i) => (
              <span className={clsx(styles.tab, i === 0 && styles.isOn)} key={label}><span>{label}</span></span>
            ))}
            <i className={styles.tabInd} data-on="" style={{ '--k-i': 0, '--k-n': TABS.length }} />
          </div>
          <div className={styles.overview}>
            <div className={styles.introBlock}>
              <div className={styles.meet}>
                <div className={styles.meetPill}>
                  <span className={styles.meetPlay}>
                    <span className={styles.meetIcon}><Pic src="/design/profile3/play-audio.svg" width={18} height={18} /></span>
                  </span>
                  <span className={styles.wave}>
                    {WAVE.map((h, i) => <i key={i} data-on={i === 0 ? 'true' : 'false'} style={{ height: h }} />)}
                  </span>
                  <span className={styles.meetTime}><Bone w={24} h={10} /></span>
                </div>
                <span className={styles.hear}>
                  <Pic className={styles.hearTab} src="/design/profile5/hear-tab.svg" width={269.355} height={28} />
                  {p?.name && <span className={styles.hearLabel}>Hear {p.first}</span>}
                </span>
              </div>
              {stats.length > 0 && (
                <div className={styles.stats}>
                  {stats.map(([value, label], i) => (
                    <Fragment key={label}>
                      {i > 0 && <span className={styles.statDiv} />}
                      <div className={styles.stat}><b>{value}</b><span>{label}</span></div>
                    </Fragment>
                  ))}
                </div>
              )}
              {p?.languages?.length > 0 && (
                <div className={styles.langs}>
                  <span className={styles.speaks}>
                    <Pic src="/design/profile5/translate.svg" width={18} height={18} />Speaks
                  </span>
                  {p.languages.map((l) => <span className={styles.lang} key={l}>{l}</span>)}
                </div>
              )}
            </div>
          </div>
          <section className={styles.block}>
            <div className={styles.h2}><Bone w={180} h={20} r={7} style={{ margin: '2px 0' }} /></div>
            <Bone w="auto" h={190} r={24} style={{ margin: '0 var(--pad)' }} />
          </section>
          <div className={styles.spacer} />
        </div>}

        <div className={styles.bookbar} data-k-kb-bar="" aria-hidden="true">
          <div className={styles.bookbarIn}><BookBar preview={p} /></div>
        </div>
      </div>
    </div>
  );
}
