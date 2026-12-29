'use client';

/**
 * The therapist profile's skeleton (D11.10): what the sheet a card opens carries
 * (ProfileOpening) until the page is there.
 *
 * Built from the profile's own module (TherapistProfile.module.css), so every
 * part sits where the real one will: the top bar with back and share, the
 * watermark, the 150 px photo on its turning ring, name and role, the REG. NO
 * band, the three tabs, the voice intro, the stats and languages, the first
 * block, and the Book bar (a card beside the page from 1024). When the profile
 * arrives, the skeleton dissolves into it with nothing moving.
 *
 * `preview`: what the card already knew ({ name, role, photo, thumb, years, price,
 * languages, reg, bookable, nextAt }). It is drawn as the profile draws it, so only
 * what is really unknown is a placeholder. Those pulse on the shared .km-skeleton
 * (still under reduced motion). Back works while it waits; nothing else is
 * interactive, and the sheet answers it (data-opening-back).
 */

import { Fragment } from 'react';
import clsx from 'clsx';
import Image from 'next/image';
import { availabilityText } from '@/components/composites/AvailabilityLine';
import { RevealImg } from '@/components/primitives/RevealImg';
import { DEMO_MEDIA_ON } from '@/data/demoProfileMedia';
import { NOT_TAKING } from '@/lib/notBookable';
import { WAVE, initials } from './profileData';
import styles from './TherapistProfile.module.css';

const Bone = ({ w = '100%', h = 14, r = 8, style, className }) => (
  <span className={clsx('km-skeleton', className)} aria-hidden="true"
    style={{ display: 'block', width: w, height: h, borderRadius: r, flex: 'none', ...style }} />
);

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.67, strokeLinecap: 'round', strokeLinejoin: 'round' };
const BACK = <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 15 7.5 10l5-5" {...S} /></svg>;
const SHARE = <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M17.5 10v3.5c0 1.4 0 2.1-.27 2.64a2.5 2.5 0 0 1-1.1 1.09c-.53.27-1.23.27-2.63.27h-7c-1.4 0-2.1 0-2.64-.27a2.5 2.5 0 0 1-1.09-1.1C2.5 15.6 2.5 14.9 2.5 13.5V10M13.33 5.83 10 2.5m0 0L6.67 5.83M10 2.5v10" {...S} /></svg>;

/** One of the profile's own pictures, as is, so the file is the one the profile draws. */
const Pic = ({ width, height, ...rest }) => (
  <Image alt="" width={Math.round(width)} height={height} unoptimized loading="eager" style={{ width, height }} {...rest} />
);

/** Media is only sure while the demo set fills it (data/demoProfileMedia). */
const TABS = ['Overview', 'About', ...(DEMO_MEDIA_ON ? ['Media'] : [])];

/** The Book bar's words, as TherapistProfile writes them. */
function BookBar({ preview }) {
  if (!preview) {
    return (
      <>
        <div className={styles.next} style={{ gap: 6, padding: '3px 0 4px' }}>
          <Bone w={104} h={14} /><Bone w={136} h={18} />
        </div>
        <Bone w={152} h={40} r={9999} />
      </>
    );
  }
  if (!preview.bookable) return <div className={styles.next}><span className={styles.nextSlot}>{NOT_TAKING}</span></div>;
  const avail = availabilityText({ nextAt: preview.nextAt });
  return (
    <>
      <div className={styles.next}>
        <span className={styles.nextCap}>{avail.label}</span>
        {preview.nextAt
          ? (
            <span className={styles.nextSlot}>
              {avail.value}
              {avail.bolt && <Pic src="/design/profile3/flash.svg" width={14} height={14} />}
            </span>
          )
          : <span className={styles.nextSlot} style={{ height: 24 }}><Bone w={112} h={16} /></span>}
      </div>
      <span className={styles.book} style={{ display: 'flex', alignItems: 'center' }}>
        <span className={styles.bookLabel}>Book a session</span>
      </span>
    </>
  );
}

/** The pictures the sheet draws, which the card fetches ahead so none pops in as it slides. */
export const SHEET_PICTURES = ['old-logo-watermark.webp', 'play-audio.svg', 'hear-tab.svg', 'translate.svg', 'reg-verified.svg', 'flash.svg']
  .map((f) => `/design/profile3/${f}`);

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
          <div className={styles.portrait}>
            <span className={styles.watermark}>
              {/* The same file the profile draws, as is (unoptimized), so it is already loaded. */}
              <Image src="/design/profile3/old-logo-watermark.webp" alt="" width={402} height={358} unoptimized loading="eager" />
            </span>
            <span className={styles.avatar}>
              <span className={styles.ring}>
                <span className={clsx(styles.ringTurn, 'km-loop-ring')} />
              </span>
              {/* The card's own picture is already here; the profile's, framed the same, fades in over it. */}
              <span className={clsx(styles.photo, !p && 'km-pulse')}>
                {p?.thumb && p.thumb !== p.photo && <RevealImg src={p.thumb} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />}
                {p?.photo && <RevealImg src={p.photo} style={{ position: 'relative', width: '100%', height: '100%' }} />}
                {p && !p.photo && <span className={styles.initials}>{initials(p.name)}</span>}
              </span>
            </span>
          </div>
          <div className={styles.intro}>
            {p?.name
              ? <span className={styles.name}>{p.name}</span>
              : <span className={styles.name} style={{ display: 'flex', alignItems: 'center', height: 26 }}><Bone w={196} h={20} /></span>}
            {!p && <span className={styles.role} style={{ display: 'flex', alignItems: 'center', height: 20 }}><Bone w={168} h={13} /></span>}
            {p?.role && <span className={styles.role}>{p.role}</span>}
          </div>
          {p?.reg == null && <p className={styles.reg}><Bone w={132} h={12} r={6} style={{ margin: '2px 0' }} /></p>}
          {p?.reg && (
            <p className={styles.reg}>
              <Pic src="/design/profile3/reg-verified.svg" width={16} height={16} />
              <span>Reg. No: {p.reg}</span>
            </p>
          )}
        </header>

        <div className={styles.sheet} aria-hidden="true">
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
                  <Pic className={styles.hearTab} src="/design/profile3/hear-tab.svg" width={269.355} height={28} />
                  {p?.name && <span className={styles.hearLabel}>Hear {p.first}</span>}
                </span>
              </div>
              {!p && (
                <div className={styles.stats}>
                  {[0, 1].map((i) => (
                    <div className={styles.stat} key={i} style={{ gap: 6, padding: '4px 0 2px' }}>
                      <Bone w={84} h={26} /><Bone w={64} h={12} />
                    </div>
                  ))}
                </div>
              )}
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
              {!p && (
                <div className={styles.langs}>
                  {[92, 104, 80].map((w) => <Bone key={w} w={w} h={38} r={9999} />)}
                </div>
              )}
              {p?.languages?.length > 0 && (
                <div className={styles.langs}>
                  <span className={styles.speaks}>
                    <Pic src="/design/profile3/translate.svg" width={18} height={18} />Speaks
                  </span>
                  {p.languages.map((l) => <span className={styles.lang} key={l}>{l}</span>)}
                </div>
              )}
            </div>
          </div>
          <section className={styles.block}>
            <div className={styles.secHead}><Bone w={220} h={18} /></div>
            <div className={styles.concernCard} style={{ paddingTop: 20, paddingBottom: 20, display: 'flex', flexDirection: 'column', gap: 34 }}>
              {['88%', '72%', '80%'].map((w) => <Bone key={w} w={w} h={14} />)}
            </div>
          </section>
          <div className={styles.spacer} />
        </div>

        <div className={styles.bookbar} data-k-kb-bar="" aria-hidden="true">
          <div className={styles.bookbarIn}><BookBar preview={p} /></div>
        </div>
      </div>
    </div>
  );
}
