'use client';

/* Story 6.1: the content-page parts (About v3, Contact, the legal pages) with
   sample words, on the service pages' base inside data-k-skin="dec12":
   ArticleBody, ContactChannels and About's sections (MarqueeGallery, NameBand,
   BigStat, AdvisorCarousel, TeamList, PaperCard, StoryCarousel, JoinCard,
   CompanyCard). PageHead is left out: its title is a page's h1 and this page
   has its own. e2e/journeys/kit.journey.mjs checks them at 390 and 1280. */
import { AdvisorCarousel } from '@/components/sections/AdvisorCarousel';
import { ArticleBody } from '@/components/sections/ArticleBody';
import { BigStat } from '@/components/sections/BigStat';
import { CompanyCard } from '@/components/sections/CompanyCard';
import { ContactChannels } from '@/components/sections/ContactChannels';
import { JoinCard } from '@/components/sections/JoinCard';
import { MarqueeGallery } from '@/components/sections/MarqueeGallery';
import { NameBand } from '@/components/sections/NameBand';
import { PaperCard } from '@/components/sections/PaperCard';
import { StoryCarousel } from '@/components/sections/StoryCarousel';
import { TeamList } from '@/components/sections/TeamList';
import base from '@/components/templates/ServicePage/ServicePage.module.css';
import { ABOUT_V3 } from '@/data/aboutV3';
import { SUPPORT_EMAIL, SUPPORT_MAILTO, SUPPORT_PHONE_INTL, SUPPORT_TEL } from '@/lib/contact';
import styles from './kit.module.css';

const BLOCKS = [
  { type: 'h2', text: 'Article heading (example)' },
  { type: 'p', text: 'A paragraph of policy words (example).' },
  { type: 'h3', text: 'A smaller heading (example)' },
  { type: 'ul', items: ['A list item (example)', 'Another item (example)'] },
];

const PEOPLE = [
  { name: 'First advisor (example)', role: 'Psychologist', focus: 'A one-line focus that runs long (example)', chips: ['M.Phil', '5+ years'], photo: null, bio: 'A longer bio (example).' },
  { name: 'Second advisor (example)', role: 'Psychiatrist', focus: 'Another focus (example)', chips: ['MD'], photo: null, bio: 'Another bio (example).' },
  { name: 'Third advisor (example)', role: 'Counsellor', focus: 'A third focus (example)', chips: [], photo: null, bio: null },
];

export function ContentKit() {
  return (
    <section className={styles.servicePageKit} id="content-parts" aria-label="Content parts" data-testid="content-parts-kit">
      <div className={base.root} data-k-skin="dec12">
        <ArticleBody blocks={BLOCKS} />
        <ContactChannels
          rows={[
            { icon: 'mail', title: ['Write to us (example)'], links: [{ label: SUPPORT_EMAIL, href: SUPPORT_MAILTO }] },
            { icon: 'phone', title: ['Call us (example)'], links: [{ label: SUPPORT_PHONE_INTL, href: SUPPORT_TEL }] },
          ]}
          bar={{ text: 'A quiet bar (example)', label: 'A button (example)', href: '#content-parts' }}
        />
        <MarqueeGallery label="Gallery (example)" rows={ABOUT_V3.gallery.rows} />
        <NameBand {...ABOUT_V3.name} />
        <BigStat value="45+" label="A big stat (example)" />
        <AdvisorCarousel id="kit-advisors" title="Advisor carousel (example)" people={PEOPLE} />
        <TeamList
          id="kit-team"
          title="Team list (example)"
          lead="A line under it."
          founder={{ name: 'Founder (example)', role: 'A role', photo: null }}
          people={[{ name: 'A person (example)', role: 'A role', photo: null }, { name: 'Another person (example)', role: 'A role', photo: null }]}
        />
        <PaperCard {...ABOUT_V3.research} id="kit-paper" title="Paper card (example)" />
        <StoryCarousel {...ABOUT_V3.story} id="kit-story" label="Story carousel (example)" />
        <JoinCard title="Join card (example)" body="A line under it." cta={{ label: 'A link (example)', href: '#content-parts' }} image="/design/about/join.webp" />
        <CompanyCard
          name="Company card (example)"
          address={['A street (example),', 'A town 000000']}
          rows={[{ label: 'Email', value: SUPPORT_EMAIL, href: SUPPORT_MAILTO }, { label: 'Phone', value: SUPPORT_PHONE_INTL, href: SUPPORT_TEL, underline: true }]}
        />
      </div>
    </section>
  );
}

export default ContentKit;
