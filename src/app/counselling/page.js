/**
 * /counselling, the Concerns hub (story 7.2 requirement 1, 12 Dec Figma
 * "Concerns · v2" 10312:10463): "What's on your mind?" with the search, the
 * cards people often start with, the topics (each row to its condition page,
 * or to the listing with its concern), the WhatsApp nudge, the self-check band
 * and the dark WhatsApp band. The footer's "All Conditions" links land here.
 *
 * Rendered on the server from data/concernsHub; the search is the one client
 * island (ConcernsHub). The page keeps its one h1 and its words, "All
 * conditions", visually hidden under the visible headline (on the SEO review
 * session's list), and its metadata as it was. It wears the 12 Dec roles
 * (data-k-skin="dec12") on the service pages' base (ServicePage's root rules).
 */
import { ConcernsHub } from '@/components/features/concerns-hub/ConcernsHub';
import hub from '@/components/features/concerns-hub/ConcernsHub.module.css';
import { CtaBand } from '@/components/sections/CtaBand';
import { SelfCheckBand } from '@/components/sections/SelfCheckBand';
import { WhatsAppNudge } from '@/components/sections/WhatsAppNudge';
import base from '@/components/templates/ServicePage/ServicePage.module.css';
import { HUB_COPY, HUB_FEATURED, SELF_CHECKS, SELF_CHECK_LINK, hubGroups } from '@/data/concernsHub';
import { whatsappUrl } from '@/lib/contact';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'All Conditions | Online Counselling in Malayalam | Koott',
  description:
    'Every condition Koott helps with, from anxiety and depression to relationships and intimacy. Find the right page and book a Malayali psychologist online.',
  canonical: '/counselling',
});

export default function ConcernsHubPage() {
  const chat = whatsappUrl();
  return (
    <div className={base.root} data-k-skin="dec12" data-page="concerns-hub">
      <h1 className={hub.visuallyHidden}>{HUB_COPY.h1}</h1>
      <ConcernsHub
        copy={HUB_COPY}
        art={{ src: '/design/concerns/cloud-hands.webp', alt: '' }}
        featured={HUB_FEATURED}
        groups={hubGroups()}
        noMatchHref={chat}
      />
      <WhatsAppNudge
        title={HUB_COPY.nudgeTitle}
        text={HUB_COPY.nudgeText}
        action={{ label: HUB_COPY.nudgeAction, href: chat }}
      />
      <SelfCheckBand
        title={HUB_COPY.selfCheckTitle}
        text={HUB_COPY.selfCheckText}
        items={SELF_CHECKS}
        link={SELF_CHECK_LINK}
      />
      <CtaBand
        tone="dark"
        title={HUB_COPY.closingTitle}
        text={HUB_COPY.closingText}
        action={{ label: HUB_COPY.closingAction, href: chat, external: true }}
      />
    </div>
  );
}
