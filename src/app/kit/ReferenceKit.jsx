'use client';

import { useMemo, useRef, useState } from 'react';
import { TherapistCard } from '@/components/composites/TherapistCard';
import { VoiceRing, TICKS } from '@/components/composites/VoiceRing';
import { AvailabilityLine } from '@/components/composites/AvailabilityLine';
import { PlanCard } from '@/components/composites/PlanCard';
import { StoryViewer } from '@/components/composites/StoryViewer';
import { Button } from '@/components/primitives/Button';
import { Labelled, Section } from './KitLayout';
import { FilterKit } from './FilterKit';
import styles from './kit.module.css';

/* Story 3.1 (3.10 adds PlanCard): the composites Home and /lp draw (and the listing will, E04), shown
   as they render on Home. They keep the reference pages' frozen look (EX-1), so
   they sit after the kit (#kit), outside its strict focus and axe checks: the
   card's focus rings belong to story 3.11 and its held EX-4 colours to the user.
   e2e/journeys/kit.journey.mjs checks them at 390 and 1280. */

const MIN = 60_000;
const MEERA = {
  id: 'kit-meera',
  name: 'Meera Nair',
  role: 'Clinical Psychologist',
  photo: '/avatars/maria-lubin.webp',
  voice: null,
  years: 9,
  price: 1500,
  languages: ['Malayalam', 'English'],
  tags: ['Anxiety', 'Depression', 'Relationships', 'Stress and burnout', 'Sleep'],
};
const ARJUN = {
  id: 'kit-arjun',
  name: 'Arjun Varma',
  role: 'Counselling Psychologist',
  photo: '/avatars/michael-ekstrom.webp',
  voice: null,
  years: 6,
  price: 1200,
  languages: ['Malayalam'],
  tags: ['Career', 'Anger'],
};

/** The story viewer's demo clips (the profile's demo set, data/demoProfileMedia). */
const STORIES = [
  { title: 'A short hello', url: '/demo/story-1.mp4', poster: '/demo/story-1.webp' },
  { title: 'What a first session is like', url: '/demo/story-2.mp4', poster: '/demo/story-2.webp' },
];

/** Two starts on the visitor's clock: in 16 minutes, and 11 AM tomorrow. */
function startsFromNow() {
  const now = new Date();
  const later = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 11, 0, 0);
  return { soon: new Date(now.getTime() + 16 * MIN).toISOString(), later: later.toISOString() };
}

/** A soft, speech-like level for the ring demo (no audio plays on the kit). */
function useFakeVoice() {
  const frame = useRef({ level: 0, bands: Array(TICKS).fill(0) });
  return useMemo(() => ({
    getProgress: () => ((performance.now() / 8000) % 1),
    readVoice: () => {
      const t = performance.now() / 1000;
      const f = frame.current;
      f.level = 0.45 + 0.25 * Math.sin(t * 5.1) * Math.sin(t * 1.7);
      for (let i = 0; i < TICKS; i += 1) f.bands[i] = 0.35 + 0.3 * Math.sin(t * 6 + i * 0.5) * Math.sin(t * 2.3 + i * 0.13);
      return f;
    },
  }), []);
}

export function ReferenceKit() {
  // "Next available" is read from the visitor's clock after hydration, so the
  // starts are set relative to now (the server never prints them).
  const [at] = useState(startsFromNow);
  const voice = useFakeVoice();
  const portrait = useRef(null);
  const [viewer, setViewer] = useState(null); // 'story' | 'video' while one is open
  const [booked, setBooked] = useState(false);

  return (
    <div className={styles.kit} id="kit-reference" data-testid="reference-kit">
      <header className={styles.head}>
        <h2 className={styles.h2}>Reference composites</h2>
        <p className={styles.lede}>
          Shared parts with the reference pages&rsquo; frozen look (EX-1), as Home draws them.
        </p>
      </header>

      <Section id="therapist-card" title="TherapistCard" note="Home's therapist card, shared with /lp and the listing: the voice note, the Tap to listen hint (first card only, remembered once closed), the concern pills' marquee, Next available after hydration, and its two links.">
        <div className={styles.cards} data-testid="therapist-card-demo">
          <TherapistCard therapist={MEERA} nextAt={at.soon} slotsOnDay={3} profileHref="#therapist-card" bookHref="#therapist-card" hint />
          <TherapistCard therapist={ARJUN} nextAt={at.later} slotsOnDay={2} profileHref="#therapist-card" bookHref="#therapist-card" />
        </div>
      </Section>

      <Section id="voice-ring" title="VoiceRing" note="The waveform round the portrait while a voice note plays: 72 ticks follow the voice, the played part turns darker. Here it follows a stand-in level, with no audio.">
        <Labelled label="Playing">
          <span className={styles.ringDemo} data-testid="voice-ring-demo">
            <VoiceRing playing getProgress={voice.getProgress} readVoice={voice.readVoice} portraitRef={portrait} />
            <span ref={portrait} className={styles.ringDot} aria-hidden="true" />
          </span>
        </Labelled>
      </Section>

      <Section id="availability-line" title="AvailabilityLine" note="A therapist's next free time from the card order: within the hour, later with the other starts left that day, and none.">
        <div className={styles.availDemo} data-testid="availability-demo">
          <AvailabilityLine nextAt={at.soon} slotsOnDay={3} />
          <AvailabilityLine nextAt={at.later} slotsOnDay={2} />
          <AvailabilityLine nextAt={null} />
        </div>
      </Section>

      <Section id="plan-card" title="PlanCard" note="The ad landing page's plan card, shared with Pricing and the condition pages: the starting price, what it includes, and its booking link. On /lp its corners stay plain (held); here they take the squircle.">
        <div className={styles.cards} data-testid="plan-card-demo">
          <PlanCard
            price={749}
            includes={['Licensed Malayali therapist', 'Video, audio or chat', 'Private and confidential']}
            cta={{ label: 'Book a session', href: '#plan-card' }}
          />
        </div>
      </Section>

      <Section id="story-viewer" title="StoryViewer" note="The therapist profile's story and video viewer (story 3.2): Back, a segment per story, mute and close; the photo on its 2 px lime ring with Book a session; the video viewer's play button and scrubber, Swipe up for the next video. Escape, Back and ✕ close it.">
        <div className={styles.availDemo} data-testid="story-viewer-demo">
          <Button kind="secondary" size="md" onPress={() => setViewer('story')}>Open the story viewer</Button>
          <Button kind="secondary" size="md" onPress={() => setViewer('video')}>Open the video viewer</Button>
          {booked && <p data-testid="story-viewer-booked">Book a session was pressed</p>}
        </div>
        {viewer && (
          <StoryViewer
            items={STORIES}
            mode={viewer}
            name={MEERA.name}
            photo={MEERA.photo}
            verified
            onClose={() => setViewer(null)}
            onBook={() => { setViewer(null); setBooked(true); }}
          />
        )}
      </Section>

      <FilterKit />
    </div>
  );
}

export default ReferenceKit;
