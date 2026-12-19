/**
 * The closing card (D2.4; Figma "Take the first step today" 10699:14007 in the
 * confirmed frame 10699:12890; the SEO doc's item n). A 412-tall lime card whose
 * lower part sits on the footer (src/app/page.js HOME_FOOTER_OVERLAP): Figma's
 * faint pattern, a lime wash, the soft horizon and the smiling near-white clover
 * in its glow under the words (D11.6, Figma 10707:12676), Figma's green arc
 * behind the card, then "Book a session" to the therapist listing. Words:
 * homeContent HOME_CTA.
 */

import Image from 'next/image';
import Link from 'next/link';
import { LISTING_PATH } from '@/lib/filters/listingUrl';
import { HOME_CTA as C } from './homeContent';
import s from './HomeCta.module.css';

const ART = '/design/home5';
const ART6 = '/design/home6';

export default function HomeCta() {
  return (
    <section className={s.section} aria-labelledby="home-cta">
      {/* Figma's green arc (10756:18330): the footer's green, rising behind the card. */}
      <Image className={s.curve} src={`${ART6}/cta-curve.svg`} alt="" width={635} height={281} unoptimized aria-hidden="true" />
      <div className={s.card}>
        <span className={s.art} aria-hidden="true">
          <Image className={s.shapes} src={`${ART}/cta-shapes.svg`} alt="" width={370} height={412} unoptimized />
          <span className={s.wash} />
          {/* D11.6, Figma 10707:12717–12724: the horizon (a soft white-to-lime shape,
              blurred), then the near-white clover face, its lime glow, and the eyes and smile. */}
          <Image className={s.horizon} src={`${ART6}/cta-horizon.svg`} alt="" width={1241} height={1241} unoptimized />
          <Image className={s.face} src={`${ART6}/cta-face.svg`} alt="" width={252} height={252} unoptimized />
          <Image className={s.faceGlow} src={`${ART6}/cta-glow.svg`} alt="" width={475} height={475} unoptimized />
          <Image className={s.eyeLeft} src={`${ART6}/cta-eye-left.svg`} alt="" width={40} height={12} unoptimized />
          <Image className={s.eyeRight} src={`${ART6}/cta-eye-right.svg`} alt="" width={40} height={12} unoptimized />
          <Image className={s.smile} src={`${ART6}/cta-smile.svg`} alt="" width={71} height={16} unoptimized />
        </span>
        {/* The laptop card's own art (D10.3; Figma 10759:6781 less its words): shown from 1100. */}
        <Image className={s.desktopArt} src="/design/home-desktop/cta-art.svg" alt="" width={1200} height={440} unoptimized aria-hidden="true" />
        <div className={s.copy}>
          <h2 className={s.title} id="home-cta">{C.title[0]}<br />{C.title[1]}</h2>
          <p className={s.body}>{C.body}</p>
          <div className={s.actionRow}>
            <Link className={s.action} href={LISTING_PATH}>{C.action}</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
