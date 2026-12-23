'use client';

/**
 * The therapist profile's route skeleton (D11.10; app/service-page/[slug]/loading.js).
 *
 * Built from the profile's own module (TherapistProfile.module.css), so every
 * part sits where the real one will: the top bar with back and share, the
 * watermark, the 150 px photo on its turning ring, name and role, the REG. NO
 * band, the three tabs, the voice intro, the stats and languages, the first
 * block, and the frosted Book bar (a card beside the page from 1024). When the
 * profile arrives, the skeleton dissolves into it (RouteSkeleton's
 * ::view-transition-old(.k-skeleton) fade, app/motion.css), with nothing moving.
 *
 * Grey placeholders pulse on the shared .km-skeleton (still under reduced
 * motion). Back works while it waits; nothing else is interactive.
 */

import { PHOTO_MORPH } from '@/lib/photoMorph';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import Image from 'next/image';
import { goBack } from '@/lib/clientJourney';
import { markSkeletonShown } from './profileSkeletonMark';
import styles from './TherapistProfile.module.css';
import own from './ServicePageClient.module.css';

const Bone = ({ w = '100%', h = 14, r = 8, style, className }) => (
  <span className={clsx('km-skeleton', className)} aria-hidden="true"
    style={{ display: 'block', width: w, height: h, borderRadius: r, flex: 'none', ...style }} />
);

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.67, strokeLinecap: 'round', strokeLinejoin: 'round' };
const BACK = <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 15 7.5 10l5-5" {...S} /></svg>;
const SHARE = <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M17.5 10v3.5c0 1.4 0 2.1-.27 2.64a2.5 2.5 0 0 1-1.1 1.09c-.53.27-1.23.27-2.63.27h-7c-1.4 0-2.1 0-2.64-.27a2.5 2.5 0 0 1-1.09-1.1C2.5 15.6 2.5 14.9 2.5 13.5V10M13.33 5.83 10 2.5m0 0L6.67 5.83M10 2.5v10" {...S} /></svg>;

export default function ProfileSkeleton() {
  const router = useRouter();
  useEffect(() => markSkeletonShown(), []);

  return (
    <div className={own.own}>
      <div className={clsx(styles.page, styles.skeleton)} data-k-skin="dec12" data-profile-skeleton=""
        role="status" aria-live="polite" aria-busy="true">
        <span className={styles.srOnly}>Loading profile</span>
        <div className={styles.wrap}>
          <div className={styles.bar}>
            <button type="button" className={clsx(styles.round, 'km-press')} onClick={() => goBack(router, '/book-malayali-psychologists')} aria-label="Go back">{BACK}</button>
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
                <span className={clsx(styles.photo, 'km-pulse')} style={{ viewTransitionName: PHOTO_MORPH }} />
              </span>
            </div>
            <div className={styles.intro}>
              <span className={styles.name} style={{ display: 'flex', alignItems: 'center', height: 26 }}><Bone w={196} h={20} /></span>
              <span className={styles.role} style={{ display: 'flex', alignItems: 'center', height: 20 }}><Bone w={168} h={13} /></span>
            </div>
            <p className={styles.reg}><Bone w={132} h={12} r={6} style={{ margin: '2px 0' }} /></p>
          </header>

          <div className={styles.sheet} aria-hidden="true">
            <div className={styles.tabs}>
              {[64, 48, 46].map((w) => (
                <span className={styles.tab} key={w}><Bone w={w} h={14} /></span>
              ))}
            </div>
            <div className={styles.overview}>
              <div className={styles.introBlock}>
                <div className={styles.meet}>
                  <div className={styles.meetPill}>
                    <Bone w={42} h={42} r={9999} />
                    <Bone h={14} r={7} style={{ flex: '1 1 0', minWidth: 0 }} />
                    <Bone w={28} h={12} style={{ marginLeft: 8 }} />
                  </div>
                  <span className={styles.hear} style={{ alignItems: 'center' }}><Bone w={96} h={12} /></span>
                </div>
                <div className={styles.stats}>
                  {[0, 1].map((i) => (
                    <div className={styles.stat} key={i} style={{ gap: 6, padding: '4px 0 2px' }}>
                      <Bone w={84} h={26} /><Bone w={64} h={12} />
                    </div>
                  ))}
                </div>
                <div className={styles.langs}>
                  {[92, 104, 80].map((w) => <Bone key={w} w={w} h={38} r={9999} />)}
                </div>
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
            <div className={styles.bookbarIn}>
              <div className={styles.next} style={{ gap: 6, padding: '3px 0 4px' }}>
                <Bone w={104} h={14} /><Bone w={136} h={18} />
              </div>
              <Bone w={152} h={40} r={9999} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
