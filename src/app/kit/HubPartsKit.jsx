'use client';

/* Story 7.2: the hub parts (the Concerns hub, and the Blog hub's in 6.2) with
   sample words, on the service pages' base inside data-k-skin="dec12":
   HubHero with HubSearch, CardCarousel, TopicGroup / TopicRow (every shape and
   colour Figma draws), WhatsAppNudge and SelfCheckBand. e2e/journeys/kit.journey.mjs
   checks them at 390 and 1280. */
import { useState } from 'react';
import { CardCarousel } from '@/components/sections/CardCarousel';
import { HubHero, HubSearch } from '@/components/sections/HubHero';
import { SelfCheckBand } from '@/components/sections/SelfCheckBand';
import { TOPIC_SHAPES, TopicGroup } from '@/components/sections/TopicRow';
import { WhatsAppNudge } from '@/components/sections/WhatsAppNudge';
import base from '@/components/templates/ServicePage/ServicePage.module.css';
import styles from './kit.module.css';

export const KIT_TOPIC_ROWS = Object.entries(TOPIC_SHAPES).flatMap(([shape, colours]) => colours.map((colour) => ({
  slug: `${shape}-${colour}`, label: `${shape} · ${colour} (example)`, shape, colour, href: '#hub-parts',
})));

const CARDS = [
  { title: 'Lime card (example)', body: 'A line under it.', image: '/design/concerns/breathe.webp', tone: 'lime', href: '#hub-parts-1' },
  { title: 'Blue card (example)', body: 'A line under it.', image: '/design/concerns/monsoon-window.webp', tone: 'blue', href: '#hub-parts-2' },
  { title: 'Pink card (example)', body: 'A line under it.', image: '/design/concerns/couple-sofa.webp', tone: 'pink', href: '#hub-parts-3' },
  { title: 'Fourth card (example)', body: 'So the row scrolls on a laptop too.', image: '/design/concerns/breathe.webp', tone: 'lime', href: '#hub-parts-4' },
  { title: 'Fifth card (example)', body: 'A line under it.', image: '/design/concerns/monsoon-window.webp', tone: 'blue', href: '#hub-parts-5' },
];

export function HubPartsKit() {
  const [q, setQ] = useState('');
  return (
    <section className={styles.servicePageKit} id="hub-parts" aria-label="Hub parts" data-testid="hub-parts-kit">
      <div className={base.root} data-k-skin="dec12">
        <HubHero title="Hub hero (example)" lead="A line under the headline." art={{ src: '/design/concerns/cloud-hands.webp', alt: '' }}>
          <HubSearch id="kit-hub-search" label="Search (example)" placeholder="Try a word" value={q} onChange={setQ} />
        </HubHero>
        <CardCarousel id="kit-carousel" title="Card carousel (example)" items={CARDS} />
        <div className={styles.hubKitTopics}>
          <TopicGroup id="kit-topics" title="Topic rows (example)" rows={KIT_TOPIC_ROWS} />
        </div>
        <WhatsAppNudge title="WhatsApp nudge (example)" text="A line." action={{ label: 'Chat', href: 'https://wa.me/918606040400' }} />
        <SelfCheckBand
          title="Self-check band (example)"
          text="A line."
          items={[{ title: 'A self-check (example)', meta: '10 questions, 3 minutes', href: '#hub-parts' }]}
          link={{ label: 'A link (example)', href: '#hub-parts' }}
          headingLevel={3}
        />
      </div>
    </section>
  );
}

export default HubPartsKit;
