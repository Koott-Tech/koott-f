'use client';

/**
 * The Concerns hub's interactive part (story 7.2 requirement 1, Figma
 * 10312:10463): the lilac hero with the search field, "People often start
 * here", and "Browse by topic". The search filters the topic rows by their
 * label as the visitor types (data/concernsHub filterGroups); with nothing
 * left it shows the no-match line and the WhatsApp link. While a search is
 * on, the start-here cards step aside so the rows come up under the field.
 *
 * Every row is in the server's HTML (an empty search keeps them all), so the
 * page reads and links the same with JavaScript off.
 */
import { useMemo, useRef, useState } from 'react';
import { CardCarousel } from '@/components/sections/CardCarousel';
import { HubHero, HubSearch } from '@/components/sections/HubHero';
import { TopicGroup } from '@/components/sections/TopicRow';
import { filterGroups } from '@/data/concernsHub';
import styles from './ConcernsHub.module.css';

export function ConcernsHub({ copy, art, featured = [], groups = [], noMatchHref }) {
  const [query, setQuery] = useState('');
  const browse = useRef(null);
  const shown = useMemo(() => filterGroups(groups, query), [groups, query]);
  const searching = query.trim() !== '';

  return (
    <>
      <HubHero title={copy.title} lead={copy.lead} art={art}>
        <HubSearch
          label={copy.searchLabel}
          placeholder={copy.searchPlaceholder}
          value={query}
          onChange={setQuery}
          onSubmit={() => browse.current?.scrollIntoView({ block: 'start' })}
        />
      </HubHero>
      {searching ? null : <CardCarousel id="start-here" title={copy.featuredTitle} items={featured} />}
      <section ref={browse} className={styles.browse} aria-labelledby="browse-title">
        <h2 id="browse-title" className={styles.title}>{copy.browseTitle}</h2>
        {shown.map((g) => <TopicGroup key={g.key} id={g.key} title={g.title} rows={g.rows} />)}
        <div aria-live="polite" className={styles.status}>
          {shown.length ? null : (
            <p className={styles.noMatch}>
              {copy.noMatch}{' '}
              <a href={noMatchHref} target="_blank" rel="noopener noreferrer" className={styles.noMatchLink}>{copy.noMatchAction}</a>
            </p>
          )}
        </div>
      </section>
    </>
  );
}

export default ConcernsHub;
