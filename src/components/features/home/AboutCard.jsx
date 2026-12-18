/**
 * The About card (D2.4; Figma "About · New to Koott" 10699:13931 in the
 * confirmed frame 10699:12890; the SEO doc's item j: a short card that leads
 * to the About page, like the WhatsApp one). The clover tile, "New to Koott?",
 * the two-line title and a full-width "About us", with Figma's taped polaroid
 * of the team at the top right. Words: homeContent ABOUT_CARD.
 */

import Image from 'next/image';
import Link from 'next/link';
import { SITE_PAGES } from '@/components/site/sitePages';
import { ABOUT_CARD as A } from './homeContent';
import s from './AboutCard.module.css';

export default function AboutCard() {
  return (
    <section className={s.section} aria-labelledby="home-about">
      <div className={s.card}>
        <div className={s.body}>
          <span className={s.iconTile} aria-hidden="true">
            <Image src="/design/home5/about-clover.svg" alt="" width={31} height={31} style={{ width: 30.508, height: 30.517 }} unoptimized />
          </span>
          <div className={s.text}>
            <p className={s.eyebrow}>{A.eyebrow}</p>
            <h2 className={s.title} id="home-about">{A.title[0]}<br />{A.title[1]}</h2>
          </div>
          <Link className={s.action} href={SITE_PAGES.about.href}>{A.action}</Link>
        </div>
        <figure className={s.polaroid} aria-hidden="true">
          <Image
            className={s.photo}
            src="/design/home5/team-koott.webp"
            alt=""
            width={900}
            height={404}
            sizes="206px"
            style={{ width: 102.385, height: 94.51 }}
          />
          <figcaption className={s.caption}>{A.caption}</figcaption>
        </figure>
        <span className={s.tape} aria-hidden="true" />
      </div>
    </section>
  );
}
