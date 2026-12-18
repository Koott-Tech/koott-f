/**
 * ArticleHero (sections, story 6.2): the top of a blog post on the 12 Dec
 * design (Figma 10312:11486): on the cream band, "Blog / {category}", the h1,
 * the people chips ("Written by" and, only when the post names one, "Verified
 * by"), then the post's picture full width under the page's white curve.
 *
 *   <ArticleHero
 *     crumbs={[{ label: 'Blog', href: '/blog' }, { label: 'Anxiety', href: '/blog/categories/anxiety' }]}
 *     title="Anxiety vs stress: …"
 *     author={{ name, avatarUrl, href }}  reviewer={null}
 *     image="https://…"
 *   />
 *
 * The title is the page's h1 (`headingLevel` changes it, for the kit).
 * A person without a photo shows their initials. Nothing is drawn for a person
 * the post does not name. The picture is the page's largest (fetchPriority high).
 */
import Link from 'next/link';
import { sizedImg } from '@/lib/imageSize';
import { Breadcrumb } from '../Breadcrumb';
import styles from './ArticleHero.module.css';

const initials = (name) => String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export function PersonFace({ person, size = 30, className }) {
  if (person?.avatarUrl) {
    return <img className={className} {...sizedImg(person.avatarUrl, [size, size * 2, size * 3], `${size}px`)} alt="" width={size} height={size} loading="lazy" style={{ width: size, height: size }} />;
  }
  return (
    <span className={`${className || ''} ${styles.initials}`} aria-hidden="true" style={{ width: size, height: size, fontSize: Math.round(size * 0.37) }}>
      {initials(person?.name)}
    </span>
  );
}

function Chip({ label, person }) {
  const name = person.href ? <Link href={person.href} className={styles.name}>{person.name}</Link> : <span className={styles.name}>{person.name}</span>;
  return (
    <div className={styles.chip}>
      <PersonFace person={person} className={styles.face} />
      <span className={styles.chipText}>
        <span className={styles.chipLabel}>{label}</span>
        {name}
      </span>
    </div>
  );
}

export function ArticleHero({ crumbs = [], title, author, reviewer, image, headingLevel = 1 }) {
  const H = `h${headingLevel}`;
  return (
    <header className={styles.hero}>
      <div className={styles.head}>
        <Breadcrumb items={crumbs} lastIsPage={false} className={styles.crumbs} />
        <H className={styles.title}>{title}</H>
        {author || reviewer ? (
          <div className={styles.chips}>
            {author ? <Chip label="Written by" person={author} /> : null}
            {reviewer ? <Chip label="Verified by" person={reviewer} /> : null}
          </div>
        ) : null}
      </div>
      {image ? (
        <div className={styles.media}>
          <img {...sizedImg(image, [402, 804, 1206, 1536], '(max-width: 767px) 100vw, 768px')} alt="" fetchPriority="high" />
        </div>
      ) : null}
      <img className={styles.curve} src="/design/service/curve-edge.svg" alt="" width={900} height={220} style={{ width: 900, height: 220 }} />
    </header>
  );
}

export default ArticleHero;
