/**
 * ServicePage (templates, story 7.1): the condition, city and other ported
 * pages, drawn from a section list (lib/servicePage/adapters) in the 12 Dec
 * design. Presentational: it fetches nothing, so the server route and the 7.2
 * builders' previews both render it. The root carries data-k-skin="dec12" so
 * the roles take their 12 Dec values; it is a div because the route's
 * PageShell is the page's <main>.
 *
 *   <ServicePage sections={[{ kind: 'hero', props }, { kind: 'text', props: { title, blocks } }, …]} />
 *
 * Section kinds: SECTION_KINDS. A "text" section's blocks: p, h3, numbered,
 * h2 (a heading that starts a new part of the section), darkList, quote, bio,
 * hospitals, helpline, tiles, link, and from story 7.2 video (a CMS page's
 * video, VideoEmbed) and rows (a list of row links, TopicRow), and from story 8.2
 * picture (a round photo, CirclePhoto) (BLOCK_KINDS).
 * An unknown kind is skipped.
 *
 * D6.4a adds the marketing hubs' kinds: expertCards, whyPanel, countries,
 * serviceTiles, and the hero's `media: { kind: 'team' }` (TeamArt) and
 * `{ kind: 'art', src }` (the round art with the hub's room around it).
 *
 * D6.4b adds the Services pages' kinds: serviceCards (the hub's cards) and
 * checkCard ("Who should take …?"); serviceTiles takes `look="feature"` and
 * conditionChips `arrows` for the service template (Figma 10455:8062); and
 * the Resources pages' videoStories (/videos, the StoryViewer grid) and
 * linkColumns (/sitemap).
 */
import { Fragment } from 'react';
import { ContentTeasers } from '@/components/sections/ContentTeasers';
import { CheckCard } from '@/components/sections/CheckCard';
import { CirclePhoto } from '@/components/sections/CirclePhoto';
import { ConditionChips } from '@/components/sections/ConditionChips';
import { CountryList } from '@/components/sections/CountryList';
import { CtaBand } from '@/components/sections/CtaBand';
import { DarkList } from '@/components/sections/DarkList';
import { ExpertCards } from '@/components/sections/ExpertCards';
import { FaqSection } from '@/components/sections/FaqSection';
import { FeaturedTherapistBio } from '@/components/sections/FeaturedTherapistBio';
import { HelplineCard } from '@/components/sections/HelplineCard';
import { HospitalAccordion } from '@/components/sections/HospitalAccordion';
import { LinkColumns } from '@/components/sections/LinkColumns';
import { NumberedList } from '@/components/sections/NumberedList';
import { PillLink } from '@/components/sections/PillLink';
import { PlanGrid } from '@/components/sections/PlanGrid';
import { QuoteCard } from '@/components/sections/QuoteCard';
import { ReviewsRow } from '@/components/sections/ReviewsRow';
import { ServiceCards } from '@/components/sections/ServiceCards';
import { ServiceHero } from '@/components/sections/ServiceHero';
import { ServiceTiles } from '@/components/sections/ServiceTiles';
import { ShapeCardGrid } from '@/components/sections/ShapeCardGrid';
import { StatTiles } from '@/components/sections/StatTiles';
import { Steps } from '@/components/sections/Steps';
import { SymptomChecklist } from '@/components/sections/SymptomChecklist';
import { TeamArt } from '@/components/sections/TeamArt';
import { TextSection } from '@/components/sections/TextSection';
import { TherapistRow } from '@/components/sections/TherapistRow';
import { TileGrid } from '@/components/sections/TileGrid';
import { TopicRow } from '@/components/sections/TopicRow';
import { VideoCard } from '@/components/sections/VideoCard';
import { VideoEmbed } from '@/components/sections/VideoEmbed';
import { VideoStories } from '@/components/sections/VideoStories';
import { WhyPanel } from '@/components/sections/WhyPanel';
import styles from './ServicePage.module.css';

function heroMedia(media) {
  // D6.4a: the Experts hub's team photo over the warm curve (Figma 10456:8096).
  if (media?.kind === 'team') return <TeamArt />;
  if (!media?.src) return null;
  if (media.kind === 'circle') return <CirclePhoto src={media.src} alt={media.alt} />;
  // D6.4a: the Locations hub's round art, 8 above and 24 below (Figma 10457:8083).
  if (media.kind === 'art') return <div className={styles.heroArt}><CirclePhoto src={media.src} alt={media.alt} /></div>;
  return <VideoCard src={media.src} title={media.title} loading="eager" />;
}

const SECTIONS = {
  hero: (p) => <ServiceHero {...p} art={p.media?.kind} media={heroMedia(p.media)} />,
  stats: (p) => <StatTiles {...p} />,
  therapists: (p) => <TherapistRow {...p} />,
  steps: (p) => <Steps {...p} />,
  shapeCards: (p) => <ShapeCardGrid {...p} />,
  plans: (p) => <PlanGrid {...p} />,
  reviews: (p) => <ReviewsRow {...p} />,
  band: (p) => <CtaBand {...p} />,
  checklist: (p) => <SymptomChecklist {...p} />,
  teasers: (p) => <ContentTeasers {...p} />,
  faq: (p) => <FaqSection {...p} />,
  // D6.3: the location template's "Conditions We Treat" (Figma 10459:8142).
  conditionChips: (p) => <ConditionChips {...p} />,
  // D6.4a: the marketing hubs (Experts 10456:8052, Locations 10457:8038).
  expertCards: (p) => <ExpertCards {...p} />,
  whyPanel: (p) => <WhyPanel {...p} />,
  countries: (p) => <CountryList {...p} />,
  serviceTiles: (p) => <ServiceTiles {...p} />,
  // D6.4b: the Services hub (10454:8075) and the service template (10455:8062).
  serviceCards: (p) => <ServiceCards {...p} />,
  checkCard: (p) => <CheckCard {...p} />,
  // D6.4b: the Resources pages (/videos, /sitemap).
  videoStories: (p) => <VideoStories {...p} />,
  linkColumns: (p) => <LinkColumns {...p} />,
  text: ({ blocks = [], ...p }) => (
    <TextSection {...p}>{blocks.map((b, i) => <Block key={`${b.kind}-${i}`} {...b} />)}</TextSection>
  ),
};

const BLOCKS = {
  p: ({ text }) => <p className={styles.para}>{text}</p>,
  h2: ({ text }) => <h2 className={styles.subSection}>{text}</h2>,
  h3: ({ text }) => <h3 className={styles.sub}>{text}</h3>,
  numbered: ({ items }) => <NumberedList items={items} />,
  darkList: ({ title, intro, items }) => <DarkList title={title} intro={intro} items={items} />,
  quote: ({ title, text, size }) => <QuoteCard title={title} text={text} size={size} />,
  bio: ({ photo, lines, paragraphs }) => <FeaturedTherapistBio photo={photo} lines={lines} paragraphs={paragraphs} />,
  hospitals: ({ items, label }) => <HospitalAccordion items={items} aria-label={label} />,
  helpline: ({ kind, ...p }) => <HelplineCard {...p} />,
  tiles: ({ items }) => <TileGrid items={items} />,
  link: ({ label, href, tone, external }) => (
    <PillLink href={href} tone={tone} external={external} className={styles.link}>{label}</PillLink>
  ),
  picture: ({ src, alt }) => <CirclePhoto src={src} alt={alt} />,
  video: ({ url, title, poster }) => <VideoEmbed url={url} title={title} poster={poster} />,
  rows: ({ items = [], label }) => (items.length ? (
    <ul className={styles.rows} aria-label={label}>
      {items.map((r) => <li key={r.href}><TopicRow href={r.href} label={r.label} shape={r.shape} colour={r.colour} /></li>)}
    </ul>
  ) : null),
};

export const SECTION_KINDS = Object.keys(SECTIONS);
export const BLOCK_KINDS = Object.keys(BLOCKS);

function Block({ kind, ...props }) {
  const draw = BLOCKS[kind];
  return draw ? draw({ kind, ...props }) : null;
}

/**
 * `wrap(section, node)` (optional, story 7.2): wraps each drawn section, e.g.
 * the admin builders' preview makes a section open its editor. Left out, the
 * page is drawn as is.
 */
export function ServicePage({ sections = [], wrap }) {
  return (
    <div className={styles.root} data-k-skin="dec12">
      {sections.map((s, i) => {
        const draw = SECTIONS[s?.kind];
        if (!draw) return null;
        const slot = <div className={styles.slot} data-section={s.kind}>{draw(s.props || {})}</div>;
        return <Fragment key={`${s.kind}-${i}`}>{wrap ? wrap(s, slot) : slot}</Fragment>;
      })}
    </div>
  );
}

export default ServicePage;
