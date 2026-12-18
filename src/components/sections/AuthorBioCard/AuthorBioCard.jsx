/**
 * AuthorBioCard (sections, story 6.2): who wrote (or checked) a post, at its
 * end (Figma 10312:11609): the quiet card, the 56 px face, "Written by {name}"
 * and a line (their bio, else their title, else Figma's "Writes for
 * Koottaksharangal, the Koott blog."). The name links to their author page
 * when they have one.
 *
 *   <AuthorBioCard label="Written by" person={{ name, avatarUrl, href }} line="…" />
 */
import Link from 'next/link';
import { PersonFace } from '../ArticleHero';
import styles from './AuthorBioCard.module.css';

export function AuthorBioCard({ label = 'Written by', person, line }) {
  if (!person?.name) return null;
  const heading = `${label} ${person.name}`;
  return (
    <div className={styles.card}>
      <PersonFace person={person} size={56} className={styles.face} />
      <div className={styles.text}>
        <p className={styles.title}>{person.href ? <Link href={person.href} className={styles.link}>{heading}</Link> : heading}</p>
        {line ? <p className={styles.line}>{line}</p> : null}
      </div>
    </div>
  );
}

export default AuthorBioCard;
