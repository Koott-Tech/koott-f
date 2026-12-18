/**
 * ServiceHero (sections, story 7.1): the top of a service page. Two looks from
 * the 12 Dec Figma:
 *
 *   variant "condition" (Concern · Anxiety, 10346:7603): breadcrumb, the h1,
 *     its line, the verified pill, two pills side by side, then `media` (the
 *     VideoCard) running into the page's white curve.
 *   variant "city" (Location · Kochi / Dubai, 10348:7508): centred on the warm
 *     band: the verified pill, the h1, its line, one pill, then `media` (the
 *     CirclePhoto) over the white curve.
 *
 *   <ServiceHero variant="condition" breadcrumb={[…]} eyebrow="…" title="…" subtitle="…"
 *     verifier={{ name, role, photo }} actions={[{ label, href, tone, external }]} media={<VideoCard …/>} />
 *
 *   variant "hub" (the marketing hubs, D6.4a: Experts 10456:8053, Locations
 *     10457:8039): centred on the warm band: the "Home › …" breadcrumb, the
 *     h1, its line, the pills side by side (wrapping), `promises` as a ticked
 *     list, then `media` (the team photo, or the round art) over the white curve.
 *
 *   <ServiceHero variant="hub" breadcrumb={[{ label: 'Home', href: '/' }, { label: 'Experts' }]}
 *     title="…" subtitle="…" actions={[…]} promises={['…']} media={<TeamArt />} />
 *
 * `art` is the hero media's kind (ServicePage passes it): the Locations hub's
 * round art ('art') sits the white curve higher (Figma 10457:8040).
 *
 * The page's one h1 is `title`; `subtitle` may be a list of lines. Anything
 * missing is left out.
 */
import Image from 'next/image';
import clsx from 'clsx';
import { Breadcrumb } from '../Breadcrumb';
import { PillLink } from '../PillLink';
import { VerifiedByPill } from '../VerifiedByPill';
import styles from './ServiceHero.module.css';

export function ServiceHero({ variant = 'condition', breadcrumb = [], eyebrow, title, subtitle, verifier, actions = [], promises = [], media = null, art }) {
  const city = variant === 'city';
  const hub = variant === 'hub';
  const pills = actions.length ? (
    <div className={styles.actions}>
      {actions.map((a) => (
        <PillLink
          key={a.label}
          href={a.href}
          tone={a.tone || 'dark'}
          external={a.external}
          fill={!city && !hub && actions.length > 1}
          size={hub ? 'lg' : undefined}
        >
          {a.label}
        </PillLink>
      ))}
    </div>
  ) : null;
  return (
    <section className={clsx(styles.hero, hub ? styles.hub : city ? styles.city : styles.condition, hub && art === 'art' && styles.hubRound)} aria-labelledby="service-title">
      <div className={styles.copy}>
        {city || hub || !breadcrumb?.length ? null : <Breadcrumb items={breadcrumb} />}
        {city && verifier ? <VerifiedByPill {...verifier} /> : null}
        <div className={styles.heading}>
          {hub && breadcrumb?.length ? <Breadcrumb items={breadcrumb} separator="›" className={styles.hubCrumbs} /> : null}
          {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
          <h1 id="service-title" className={styles.title}>{title}</h1>
          {[].concat(subtitle || []).map((line, i) => <p key={`s-${i}`} className={styles.subtitle}>{line}</p>)}
        </div>
        {!city && !hub && verifier ? <VerifiedByPill {...verifier} /> : null}
        {hub ? (
          <div className={styles.hubActions}>
            {pills}
            {promises.length ? (
              <ul className={styles.promises}>
                {promises.map((p, i) => (
                  <li key={p} className={styles.promise}>
                    {/* Figma alternates lime-300 and lime-200 ticks (300, 200, 200, 300, 300). */}
                    <span className={clsx(styles.tick, [1, 2].includes(i % 5) && styles.tickSoft)} aria-hidden="true">
                      <Image src="/design/hubs/check.svg" alt="" width={12} height={12} style={{ width: 12, height: 12 }} unoptimized />
                    </span>
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : pills}
      </div>
      {media ? <div className={styles.media}>{media}</div> : null}
      <img className={styles.curve} src="/design/service/curve-edge.svg" alt="" width={900} height={220} style={{ width: 900, height: 220 }} />
    </section>
  );
}

export default ServiceHero;
