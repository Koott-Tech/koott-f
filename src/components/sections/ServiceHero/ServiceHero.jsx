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
 * The page's one h1 is `title`; `subtitle` may be a list of lines. Anything
 * missing is left out.
 */
import clsx from 'clsx';
import { Breadcrumb } from '../Breadcrumb';
import { PillLink } from '../PillLink';
import { VerifiedByPill } from '../VerifiedByPill';
import styles from './ServiceHero.module.css';

export function ServiceHero({ variant = 'condition', breadcrumb = [], eyebrow, title, subtitle, verifier, actions = [], media = null }) {
  const city = variant === 'city';
  return (
    <section className={clsx(styles.hero, city ? styles.city : styles.condition)} aria-labelledby="service-title">
      <div className={styles.copy}>
        {city || !breadcrumb?.length ? null : <Breadcrumb items={breadcrumb} />}
        {city && verifier ? <VerifiedByPill {...verifier} /> : null}
        <div className={styles.heading}>
          {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
          <h1 id="service-title" className={styles.title}>{title}</h1>
          {[].concat(subtitle || []).map((line, i) => <p key={`s-${i}`} className={styles.subtitle}>{line}</p>)}
        </div>
        {!city && verifier ? <VerifiedByPill {...verifier} /> : null}
        {actions.length ? (
          <div className={styles.actions}>
            {actions.map((a) => (
              <PillLink key={a.label} href={a.href} tone={a.tone || 'dark'} external={a.external} fill={!city && actions.length > 1}>
                {a.label}
              </PillLink>
            ))}
          </div>
        ) : null}
      </div>
      {media ? <div className={styles.media}>{media}</div> : null}
      <img className={styles.curve} src="/design/service/curve-edge.svg" alt="" width={900} height={220} style={{ width: 900, height: 220 }} />
    </section>
  );
}

export default ServiceHero;
