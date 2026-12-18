/**
 * PillLink (sections, story 7.1): the service pages' pill links, as the 12 Dec
 * Figma draws them ("Pill / Book Now", "Pill / Whatsapp Us", "Button / Chat on
 * WhatsApp"). A link, never a button: every one goes somewhere.
 *
 *   <PillLink href="/book-malayali-psychologists">Book Now</PillLink>          tone "dark": forest, white label
 *   <PillLink tone="light" href="https://wa.me/…" external>Whatsapp Us</PillLink>   white, bordered
 *   <PillLink tone="lime" href="…">Book a Session</PillLink>                  the lime action gradient (dark bands)
 *
 * `fill` stretches it to its row's share (the hero's two side by side).
 * `size="lg"` is the 54 px pill (15 px above and below the label): a blog
 * post's "Talk to a psychologist" (Figma 10328:18248, story 6.2).
 */
import Link from 'next/link';
import clsx from 'clsx';
import styles from './PillLink.module.css';

export function PillLink({ href, tone = 'dark', external = false, fill = false, size, className, children, ...rest }) {
  const cls = clsx(styles.pill, styles[tone], fill && styles.fill, size === 'lg' && styles.lg, className);
  if (external) {
    return <a href={href} className={cls} target="_blank" rel="noopener noreferrer" {...rest}>{children}</a>;
  }
  return <Link href={href} className={cls} {...rest}>{children}</Link>;
}

export default PillLink;
