/**
 * /about-us's body (story 6.1): About v3, the 12 Dec Figma frame "About us ·
 * v3 · B (shape gallery)" (10183:13858), in its order: the hero with the shape
 * gallery, Life at Koott, the name, the numbers, the advisory board, the
 * people behind Koott, Backed by research, Our story, the founder's note, What
 * you can count on, Work with us and the company card.
 *
 *   <AboutPage content={aboutFromStored(stored)} />
 *
 * Props only: app/about-us/page.js reads the published `site_about` on the
 * server; the Pages editor previews the same part. The page's one h1 is live
 * koott.in's mission title, visually hidden (ABOUT_H1, held); "About Koott"
 * and the mission line are Figma's visible words. It wears the 12 Dec roles
 * (data-k-skin="dec12") on the service pages' base (ServicePage's root rules).
 */
import { AdvisorCarousel } from '@/components/sections/AdvisorCarousel';
import { BigStat } from '@/components/sections/BigStat';
import { CompanyCard } from '@/components/sections/CompanyCard';
import { FounderNote } from '@/components/sections/FounderNote';
import { JoinCard } from '@/components/sections/JoinCard';
import { MarqueeGallery } from '@/components/sections/MarqueeGallery';
import { NameBand } from '@/components/sections/NameBand';
import { PaperCard } from '@/components/sections/PaperCard';
import { ShapeCardGrid } from '@/components/sections/ShapeCardGrid';
import { StoryCarousel } from '@/components/sections/StoryCarousel';
import { TeamList } from '@/components/sections/TeamList';
import { VideoCard } from '@/components/sections/VideoCard';
import base from '@/components/templates/ServicePage/ServicePage.module.css';
import { ABOUT_H1, ABOUT_V3 } from '@/data/aboutV3';
import styles from './AboutPage.module.css';

export function AboutPage({ content = ABOUT_V3 }) {
  const c = content;
  return (
    <div className={`${base.root} ${styles.page}`} data-k-skin="dec12" data-page="about">
      <section className={styles.hero} aria-labelledby="about-h1">
        <h1 id="about-h1" className={styles.visuallyHidden}>{ABOUT_H1}</h1>
        <div className={styles.heroCopy}>
          <p className={styles.heroTitle}>{c.hero.title}</p>
          <p className={styles.mission}>{c.hero.mission}</p>
        </div>
        <MarqueeGallery label={c.gallery.label} rows={c.gallery.rows} />
      </section>

      <section className={styles.reels} aria-labelledby="reels-title">
        <h2 id="reels-title" className={styles.sectionTitle}>{c.reels.title}</h2>
        {/* The row scrolls sideways on phones: it takes focus so the arrow keys can move it. */}
        <ul className={styles.reelRow} tabIndex={0} aria-label={c.reels.title}>
          {c.reels.items.map((r, i) => (
            <li key={`reel-${i}`} className={styles.reel}>
              <VideoCard reel src={r.src} caption={r.title} duration={r.duration} width={168} height={238.4} />
            </li>
          ))}
        </ul>
      </section>

      <NameBand {...c.name} />

      <section className={styles.stats} aria-label={c.stats.label}>
        <ul className={styles.statList}>
          {c.stats.items.map((s) => <li key={s.label}><BigStat value={s.value} label={s.label} /></li>)}
        </ul>
      </section>

      <AdvisorCarousel title={c.advisors.title} people={c.advisors.people} />
      <TeamList {...c.leadership} />
      <PaperCard {...c.research} />
      <StoryCarousel {...c.story} />
      <FounderNote {...c.founder} />
      <ShapeCardGrid title={c.countOn.title} items={c.countOn.items} float />
      <JoinCard {...c.join} />
      <CompanyCard {...c.company} />
    </div>
  );
}

export default AboutPage;
