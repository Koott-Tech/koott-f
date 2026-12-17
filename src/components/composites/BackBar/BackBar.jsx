'use client';

import clsx from 'clsx';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/primitives/Button';
import { IconButton } from '@/components/primitives/IconButton';
import { goBack } from '@/lib/clientJourney';
import { whatsappUrl } from '@/lib/contact';
import { safeReturnPath } from '@/lib/returnUrl';
import styles from './BackBar.module.css';

/**
 * Where Back goes: `href` when it is a page on Koott, else Home. Never another
 * site (the one check every return address goes through, lib/returnUrl).
 */
export function backTarget(href, origin) {
  return safeReturnPath(href, origin) || '/';
}

/** The usual right action: "Help", which opens WhatsApp (lib/contact). */
export function HelpAction({ label = 'Help' }) {
  return (
    <Button kind="ghost" size="sm" href={whatsappUrl()} target="_blank" rel="noopener noreferrer">
      {label}
    </Button>
  );
}

/**
 * The app screens' phone bar (story 2.1, requirement 5; EXPERIENCE › Site
 * chrome; DESIGN › backbar; catalogue tpl-backbar). 56 tall: a 40px back
 * IconButton named "Back", the title centred in `title` type, and an optional
 * right action.
 *
 *   <BackBar title="Personal details" backHref="/profile" />
 *   <BackBar title="Session details" backHref="/profile/sessions" action={<HelpAction />} />
 *
 * Back (story 3.12, lib/clientJourney's goBack): one step back when there is
 * in-app history, else to `backHref` with a replace, and only ever to a page on
 * Koott (anything else goes to Home).
 */
export function BackBar({ title, backHref, action, className }) {
  const router = useRouter();
  return (
    <div className={clsx(styles.bar, className)} data-back-bar="">
      <div className={styles.start}>
        <IconButton icon="arrow-left" aria-label="Back" onPress={() => goBack(router, backTarget(backHref))} />
      </div>
      <div className={styles.title}>{title}</div>
      <div className={styles.end}>{action}</div>
    </div>
  );
}

export default BackBar;
