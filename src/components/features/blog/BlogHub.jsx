'use client';

/**
 * The Blog hub's interactive part (story 6.2 requirement 1, Figma 10312:11057):
 * the blue hero with the search field. Typing searches every published post's
 * title, excerpt and categories (one read of GET /blogs, made on the first
 * keystroke); while a search is on, its results take the place of the hub's
 * sections (`children`, the server's HTML, which stays the page without
 * JavaScript). Loading draws the rows' shapes; a failed read the error line
 * with Try again; no match its own line.
 */
import { useCallback, useMemo, useRef, useState } from 'react';
import { StateBlock } from '@/components/composites/StateBlock';
import { HubHero, HubSearch } from '@/components/sections/HubHero';
import { PostList, PostListSkeleton } from '@/components/sections/PostList';
import { publicApi } from '@/lib/api/public';
import { toRows } from './cards';
import styles from './Blog.module.css';

const norm = (s) => String(s || '').toLowerCase();

export function BlogHub({ copy, art, children }) {
  const [query, setQuery] = useState('');
  const [state, setState] = useState('idle');
  const [posts, setPosts] = useState([]);
  const results = useRef(null);

  const load = useCallback(async () => {
    setState('loading');
    try {
      const json = await publicApi.blogs.list({ limit: 200, page: 1 });
      const data = json?.data ?? json;
      setPosts(Array.isArray(data?.blogs) ? data.blogs : []);
      setState('ready');
    } catch {
      setState('error');
    }
  }, []);

  const q = norm(query.trim());
  const searching = q !== '';
  const hits = useMemo(() => (q
    ? toRows(posts.filter((p) => [p.title, p.excerpt, ...(p.categories || [])].some((f) => norm(f).includes(q))))
    : []), [posts, q]);

  const onChange = (value) => {
    setQuery(value);
    if (state === 'idle' && value.trim()) load();
  };

  return (
    <>
      <HubHero
        tone="blue"
        headingLevel={0}
        title={copy.wordmark}
        wordmark={{ src: '/design/blog/koottaksharangal.svg', width: 207.515, height: 39.497 }}
        kicker={copy.kicker}
        lead={copy.lead}
        art={art}
      >
        <HubSearch
          id="blog-search"
          label={copy.searchLabel}
          placeholder={copy.searchPlaceholder}
          value={query}
          onChange={onChange}
          onSubmit={() => results.current?.scrollIntoView({ block: 'start' })}
        />
      </HubHero>
      {searching ? (
        <section ref={results} className={styles.section} aria-labelledby="blog-results-title">
          <h2 id="blog-results-title" className={styles.visuallyHidden}>{copy.resultsTitle}</h2>
          <StateBlock
            state={state === 'idle' ? 'loading' : state === 'ready' ? 'ready' : state}
            skeleton={<PostListSkeleton count={4} />}
            onRetry={load}
          >
            <PostList posts={hits} />
            <div aria-live="polite">
              {hits.length ? null : <p className={styles.noMatch}>{copy.noMatch.replace('{q}', query.trim())}</p>}
            </div>
          </StateBlock>
        </section>
      ) : children}
    </>
  );
}

export default BlogHub;
