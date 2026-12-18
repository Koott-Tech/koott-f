'use client';

/**
 * A button that opens the application form in a Sheet (story 6.3 requirement
 * 3): "Apply for this role" on a job page, "Share your CV" in "Don't see your
 * role?" on /jobs. The sheet portals into the page's 12 Dec scope (the nearest
 * data-k-skin="dec12"), so it takes that look.
 *
 * With `slug` the form posts today's body to the role (publicApi.careers.apply);
 * without, koott-b 6.4's general application (publicApi.careers.applyGeneral).
 *
 *   <ApplySheet slug="consultant-psychologist" label="Apply for this role" title="Apply — Consultant Psychologist" />
 *   <ApplySheet look="pill" pill={{ tone: 'light' }} label="Share your CV" title="Don’t see your role?" description="…" />
 */
import { useRef, useState } from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';
import { Button } from '@/components/primitives/Button';
import { publicApi } from '@/lib/api/public';
import { generalApplyBody, jobApplyBody } from '@/lib/careers/apply';
import { Sheet } from '@/components/primitives/Sheet';
import { PillButton } from '@/components/sections/PillLink';
import { ApplyForm } from './ApplyForm';

/** The nearest 12 Dec scope of `el`, else the body: where a sheet portals. */
export const skinContainer = (el) => el?.closest('[data-k-skin="dec12"]') || document.body;

export function ApplySheet({ slug, label, title, description, look = 'button', pill = {}, idPrefix = 'apply', className }) {
  const [open, setOpen] = useState(false);
  const send = slug
    ? (form) => publicApi.careers.apply(slug, jobApplyBody(form))
    : (form) => publicApi.careers.applyGeneral(generalApplyBody(form));
  const anchor = useRef(null);
  const trigger = look === 'pill'
    ? <PillButton {...pill} onPress={() => setOpen(true)}>{label}</PillButton>
    : <Button size="lg" onPress={() => setOpen(true)} className={className}>{label}</Button>;
  return (
    <>
      <span ref={anchor} hidden />
      {trigger}
      <UNSAFE_PortalProvider getContainer={() => skinContainer(anchor.current)}>
        <Sheet isOpen={open} onOpenChange={setOpen} title={title} description={description}>
          {({ close }) => <ApplyForm send={send} onDone={close} idPrefix={idPrefix} />}
        </Sheet>
      </UNSAFE_PortalProvider>
    </>
  );
}

export default ApplySheet;
