/**
 * Our Services (D2.4, H5; Figma 10699:13842 in the confirmed frame 10699:12890; the SEO doc's item f). Eight cards
 * in Figma's order (homeContent SERVICES), each opening its service page, or the
 * therapist listing while that page is not live (serviceHref).
 *
 * "From ₹…" is the lowest active therapist's price for the service, read on the
 * server from koott-b (lib/homeSections, GET /public/services/prices), so it is
 * in the HTML and nothing moves when the page loads. A service nobody offers
 * (null) keeps its card without the price line; Assessments then shows Figma's
 * "Learn more". No price is ever written into the page.
 *
 * Props: `prices` ({ individual, couple, … } in rupees or null; {} when unread).
 */

import Image from 'next/image';
import Link from 'next/link';
import { SERVICES, SERVICES_HEAD, fromPrice, serviceHref } from './homeContent';
import s from './OurServices.module.css';

function Tile({ icon }) {
  if (!icon) {
    // Child & Teen: Figma draws this tile in place (10647:11266), cream with an amber pill.
    return <span className={s.pillTile} aria-hidden="true"><span className={s.pill} /></span>;
  }
  return <Image className={s.tile} src={`/design/home5/svc-${icon}.svg`} alt="" width={40} height={40} style={{ width: 'var(--svc-tile, 40px)', height: 'var(--svc-tile, 40px)' }} unoptimized />;
}

export default function OurServices({ prices = {} }) {
  return (
    <section className={s.section} aria-labelledby="home-services">
      <div className={s.head}>
        <h2 className={s.title} id="home-services">{SERVICES_HEAD.title}</h2>
        <p className={s.lead}>{SERVICES_HEAD.lead}</p>
      </div>
      <ul className={s.grid}>
        {SERVICES.map((svc) => {
          const from = fromPrice(prices?.[svc.key]);
          return (
            <li key={svc.key} className={s.cell}>
              <Link className={s.card} href={serviceHref(svc)} data-service={svc.key}>
                <span className={s.top}>
                  <Tile icon={svc.icon} />
                  <span className={s.name}>{svc.name}</span>
                </span>
                <span className={s.spacer} aria-hidden="true" />
                {from ? (
                  <span className={s.price}>From <b>{from}</b></span>
                ) : svc.more ? (
                  <span className={s.more}>
                    <span className={s.moreText}>{svc.more}</span>
                    <Image src="/design/home5/svc-arrow-right.svg" alt="" width={14} height={14} style={{ width: 'var(--svc-arrow, 14px)', height: 'var(--svc-arrow, 14px)' }} unoptimized />
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
