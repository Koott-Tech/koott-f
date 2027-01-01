/**
 * "Your first session, step by step" (D2.4; Figma 10699:13897 in the confirmed frame 10699:12890; unchanged from 10647:11108; the SEO doc's
 * "How it works", item h). Replaces the 12 Dec three-card "How it works". One
 * card: an illustration (the laptop keeps the chai call) over a three-step timeline (Before,
 * During, After), then a dark pill to the therapist listing, inside the card
 * since D11.6 (Figma 10707:12566). Words:
 * homeContent FIRST_SESSION.
 */

import Image from 'next/image';
import Link from 'next/link';
import clsx from 'clsx';
import { LISTING_PATH } from '@/lib/filters/listingUrl';
import { FIRST_SESSION as F } from './homeContent';
import s from './FirstSession.module.css';

export default function FirstSession() {
  return (
    // id "how": the header and menu's "How it works" (/#how) land here, as on the old section.
    <section className={s.section} id="how" aria-labelledby="home-first-session">
      <div className={s.head}>
        <h2 className={s.title} id="home-first-session">{F.title[0]}<br />{F.title[1]}</h2>
        <p className={s.lead}>{F.lead}</p>
      </div>
      <div className={s.wrap}>
        <div className={s.card}>
          <div className={s.art}>
            <Image
              className={s.artImg}
              src="/design/home5/chai-call.webp"
              alt=""
              width={800}
              height={800}
              sizes="600px"
              style={{ width: '100%', height: '100%' }}
            />
            {/* Phones and tablets: the table and chair on pale blue (31 Dec, 10872:6518). */}
            <Image className={s.scene} src="/design/koott/scene-call.webp" alt="" width={1024} height={683} sizes="(min-width: 768px) 560px, 100vw" style={{ width: '100%', height: '100%' }} />
          </div>
          <ol className={s.steps}>
            {F.steps.map((step, i) => (
              <li className={s.step} key={step.when}>
                <span className={s.rail} aria-hidden="true">
                  <span className={clsx(s.dot, i === 0 && s.isFirst)}>{i + 1}</span>
                  {i < F.steps.length - 1 && <span className={s.line} />}
                </span>
                <span className={clsx(s.text, i < F.steps.length - 1 && s.hasNext)}>
                  <span className={s.when}>{step.when}</span>
                  <span className={s.what}>{step.what}</span>
                </span>
              </li>
            ))}
          </ol>
          {/* D11.6 (Figma 10709:15103): the pill sits inside the card, full width. */}
          <div className={s.actionRow}>
            <Link className={s.action} href={LISTING_PATH}>{F.action}</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
