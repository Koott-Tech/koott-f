'use client';

import { useState } from 'react';
import { Button } from '@/components/primitives/Button';
import { BackBar, HelpAction } from '@/components/composites/BackBar';
import { ClientPageShell, SiteFooterView, SiteHeader, SiteMenu, WhatsAppButton } from '@/components/site';
import { Labelled, Section } from './KitLayout';
import styles from './kit.module.css';

// Story 2.1, group A: the site frame's parts. The headers stay in the flow here
// (position="static") and draw a previewed session, so the kit needs no
// sign-in; on a page the header is fixed and reads the real session, after
// hydration (AD-5).

export const CLIENT_PREVIEW = { kind: 'client', name: 'Asha Menon' };
export const STAFF_PREVIEW = { kind: 'staff', name: 'Irene Cherian', dashboard: '/admin' };
const SIGNED_OUT = { kind: 'signed-out' };

function HeaderDemo({ label, variant = 'solid', preview, testId }) {
  return (
    <div className={styles.stack}>
      <span className={styles.cap}>{label}</span>
      <div className={variant === 'transparent' ? styles.frameDemoDark : styles.frameDemo} data-testid={testId}>
        <SiteHeader variant={variant} position="static" preview={preview} />
      </div>
    </div>
  );
}

function MenuDemo() {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState(SIGNED_OUT);
  const show = (p) => { setPreview(p); setOpen(true); };
  return (
    <Labelled label="Open the menu">
      <Button kind="secondary" data-testid="open-site-menu" onPress={() => show(SIGNED_OUT)}>Signed out</Button>
      <Button kind="secondary" data-testid="open-site-menu-client" onPress={() => show(CLIENT_PREVIEW)}>Signed in</Button>
      <SiteMenu isOpen={open} onOpenChange={setOpen} preview={preview} />
    </Labelled>
  );
}

export function SiteFrameKit() {
  return (
    <>
      <Section id="site-header" title="SiteHeader" note="64 tall. Phone: Menu, the logo, Log in. From 1024: the logo, four links, Log in. Signed in (after hydration): the avatar and its account menu, with My sessions or Dashboard beside it from 1024. Fixed on a page; hides on scroll down.">
        <HeaderDemo label="Solid, signed out" preview={SIGNED_OUT} testId="header-solid" />
        <HeaderDemo label="Solid, signed in" preview={CLIENT_PREVIEW} testId="header-client" />
        <HeaderDemo label="Solid, staff" preview={STAFF_PREVIEW} testId="header-staff" />
        <HeaderDemo label="Transparent, over a dark hero" variant="transparent" preview={SIGNED_OUT} testId="header-transparent" />
        <HeaderDemo label="Transparent, signed in" variant="transparent" preview={CLIENT_PREVIEW} testId="header-transparent-client" />
      </Section>

      <Section id="site-menu" title="SiteMenu" note="Full screen from the left, on Sheet. Tab stays inside; Esc and Close menu close it and focus goes back; a link closes it; Therapy types opens in place.">
        <MenuDemo />
      </Section>

      <Section id="back-bar" title="BackBar" note="App screens on phones. 56 tall: Back (to the page it is given, never off Koott), the title, an optional action.">
        <div className={styles.frameDemo} data-testid="back-bar-demo">
          <BackBar title="Session details" backHref="/profile/sessions" action={<HelpAction />} />
        </div>
        <div className={styles.frameDemo}>
          <BackBar title="Personal details" backHref="/profile" />
        </div>
      </Section>

      <Section id="whatsapp-button" title="WhatsAppButton" note="One floating contact speed-dial (D10.2): the WhatsApp circle, named Contact options, opens Call and WhatsApp pills upward and turns into a close cross. Hidden while any sheet or dialog is open. Shown here in the flow.">
        <div className={styles.row} data-testid="whatsapp-demo">
          <WhatsAppButton position="static" />
        </div>
      </Section>

      <Section id="site-footer" title="SiteFooter" note="Marketing pages only. Every live footer link, under Find help, Koott, Support and Legal; phone and email from lib/contact; the 24-hour rule from lib/policy.">
        <div className={styles.frameDemo} data-testid="footer-demo">
          <SiteFooterView />
        </div>
      </Section>

      <Section id="page-shell" title="PageShell" note="A route's frame: header, the BackBar on phones, main (data-page-shell), footer and WhatsApp, each on or off. Here: the reading frame with a BackBar, no footer.">
        <div className={styles.frameDemo} data-testid="page-shell-demo">
          <div className={styles.shellDemo}>
            <ClientPageShell frame="reading" backBar={{ title: 'Receipts', backHref: '/profile' }} footer={false} demo={{ session: CLIENT_PREVIEW }}>
              <div className={styles.shellContent}>
                <span className={styles.who}>Page content</span>
                <span className={styles.when}>Centred in a 720 column from the desktop.</span>
              </div>
            </ClientPageShell>
          </div>
        </div>
      </Section>
    </>
  );
}

export default SiteFrameKit;
