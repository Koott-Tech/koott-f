/**
 * The closing card (D2.4; Figma "Take the first step today" 10699:14007 in the
 * confirmed frame 10699:12890; the SEO doc's item n). A 412-tall lime card whose
 * lower part sits on the footer (src/app/page.js HOME_FOOTER_OVERLAP): Figma's
 * faint pattern, a lime wash, a soft glow and the smiling clover under the
 * words, then "Book a session" to the therapist listing. Words: homeContent
 * HOME_CTA.
 */

import Image from 'next/image';
import Link from 'next/link';
import { LISTING_PATH } from '@/lib/filters/listingUrl';
import { HOME_CTA as C } from './homeContent';
import s from './HomeCta.module.css';

const ART = '/design/home5';

export default function HomeCta() {
  return (
    <section className={s.section} aria-labelledby="home-cta">
      <div className={s.card}>
        <span className={s.art} aria-hidden="true">
          <Image className={s.shapes} src={`${ART}/cta-shapes.svg`} alt="" width={370} height={412} unoptimized />
          <span className={s.wash} />
          <Image className={s.glow} src={`${ART}/cta-glow.svg`} alt="" width={370} height={142} unoptimized />
          <Image className={s.mascot} src={`${ART}/cta-mascot.svg`} alt="" width={370} height={305} unoptimized />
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
