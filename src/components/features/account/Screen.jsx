'use client';

/**
 * The page every account and session screen of the 31 Dec design sits in (Figma
 * 10946:9917, 10947:10030, 10947:10710 …): Back and the Help pill, the page's one h1 with
 * an optional line and a picture beside it, then the column of cards. Packages, Payments
 * and Receipts, which that design does not draw, keep account.module.css's page.
 *
 *   <Screen name="my-sessions" title="My sessions" onBack={…} help>…</Screen>
 *
 * The root carries data-k-skin="dec12" and every overlay portals inside it. `foot` is a bar
 * that stays at the bottom (a screen's one main button), `after` what sits outside the column
 * (a sheet, the toast region), `wide` lets the cards lie in a grid from 768.
 */

import { SizedIcon } from '@/components/composites/SessionCard';
import clsx from 'clsx';
import { useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { UNSAFE_PortalProvider } from 'react-aria';
import { useOverlayHold } from '@/lib/openOverlays';
import '@/styles/session-tokens.css';
import styles from './Screen.module.css';

export const HELP_HREF = '/profile/help';

/** The floating contact button steps aside while a bottom bar is there (it would cover the button). */
function Foot({ children }) {
  useOverlayHold(true);
  return <div className={styles.foot}><div className={styles.footIn}>{children}</div></div>;
}

export function Screen({ name, title, line, art, top, onBack, help = false, foot, after, gap, children, ...rest }) {
  const rootRef = useRef(null);
  return (
    <UNSAFE_PortalProvider getContainer={() => rootRef.current}>
      <div className={styles.page} data-k-skin="dec12" {...{ [`data-${name}`]: '' }} {...rest} ref={rootRef}>
        <div className={styles.shell}>
          <div className={styles.top}>
            <button type="button" className={styles.back} aria-label="Go back" onClick={onBack}><SizedIcon name="chevron-left" size={18} /></button>
            {help ? <Link href={HELP_HREF} className={styles.help}><SizedIcon name="help-circle" size={17} />Help</Link> : null}
          </div>
          {title ? (
            <div className={styles.titleRow}>
              <div className={styles.titleText}>
                <h1 className={styles.title}>{title}</h1>
                {line ? <p className={styles.line}>{line}</p> : null}
              </div>
              {art ? <Art name={art} size={76} className={styles.art} /> : null}
            </div>
          ) : null}
          {top}
          <div className={clsx(styles.body, gap === 16 && styles.body16)}>{children}</div>
        </div>
        {foot ? <Foot>{foot}</Foot> : null}
        {after}
      </div>
    </UNSAFE_PortalProvider>
  );
}

/** A picture from the design's set at `size`; its white ground is multiplied away. */
export function Art({ name, size, className }) {
  return <Image unoptimized src={`/design/objects/${name}.webp`} alt="" width={size} height={size} className={clsx(styles.blend, className)} style={{ width: size, height: size }} />;
}

/** The lime main button of a screen, a link when `href` is given. */
export function MainButton({ href, icon, children, className, external = false, type = 'button', ...rest }) {
  const inner = <>{icon ? <SizedIcon name={icon} size={19} /> : null}{children}</>;
  const cls = clsx(styles.main, className);
  if (href && external) return <a href={href} target="_blank" rel="noopener noreferrer" className={cls} {...rest}>{inner}</a>;
  if (href) return <Link href={href} className={cls} {...rest}>{inner}</Link>;
  return <button type={type} className={cls} {...rest}>{inner}</button>;
}

/** The screens' plain sentence card ("We couldn’t find that session."). */
export const Plain = ({ children }) => <p className={styles.plain}>{children}</p>;

export { styles as screenStyles };
export default Screen;
