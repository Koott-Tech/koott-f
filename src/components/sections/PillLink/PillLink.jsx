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
 *
 * Story 6.3 (Careers v2, Events): `size="sm"` (10 / 18, 14/20: an event card's
 * "Details"), `full` (the row's whole width), the tones `outline` (white, the
 * card hairline: "Add to calendar", "Share event on X") and `limeFlat` (lime-300:
 * "Join on Google Meet" on the Live card), and PillButton (PillButton.jsx), the
 * same pill as a button (react-aria Button: `onPress`, `isDisabled`) for what happens in place
 * ("View open roles", "Request to join").
 *
 * D6.4a (the marketing hubs): the tones `ghost` (no fill, a 1.5 px forest ring:
 * "Explore Our Experts") and `white` (the dark band's white pill: "Get Guidance").
 */
import Link from 'next/link';
import clsx from 'clsx';
import styles from './PillLink.module.css';

export const pillClass = ({ tone, fill, size, full, className }) => clsx(
  styles.pill, styles[tone], fill && styles.fill, size === 'lg' && styles.lg, size === 'sm' && styles.sm, full && styles.full, className,
);

export function PillLink({ href, tone = 'dark', external = false, fill = false, size, full = false, className, children, ...rest }) {
  const cls = pillClass({ tone, fill, size, full, className });
  if (external) {
    return <a href={href} className={cls} target="_blank" rel="noopener noreferrer" {...rest}>{children}</a>;
  }
  return <Link href={href} className={cls} {...rest}>{children}</Link>;
}

export default PillLink;
