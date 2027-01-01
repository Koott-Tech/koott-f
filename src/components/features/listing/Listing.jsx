'use client';

/**
 * The therapist listing, /book-malayali-psychologists (story 4.1; R4, PG-02,
 * UX-08). Built to the 12 Dec Figma: the listing frame 7858:80302 (the top bar,
 * "Search for therapists", the chip row, the shared therapist cards), the chip
 * row 10213:7186 and the filter sheet 10213:7218 / 10214:11203.
 *
 * Top to bottom: the shared TopBar (sticky), the page's one h1 (today's text,
 * visually hidden), the search, the FilterChipRow (sticky under the bar),
 * "Resume your booking" when this browser has a draft, the TherapistGrid, then
 * "Load more" or the end-of-list line. The chips and the sheet are the one
 * therapist filter, TherapistFilters (D2.6, the same on Home; 31 Dec design): Filters,
 * the therapist type, Expertise, Language, Availability and Price, each with its own
 * small menu, and one FilterSheet with them all.
 *
 * Scrolling (31 Dec, Figma B3): on a phone the bar and the search go up with the
 * page and the filter row stays at the top; on a laptop both stay under the bar.
 * The pill's hint turns (RotatingHint, D11.5).
 * The cards keep the API's order (pinned first) and their marquee reads the
 * Expertise labels of each therapist's concerns (withConcernTags).
 *
 * Sticky (D2.6): globals.css makes <body> a scroll container (overflow-x:
 * hidden), where nothing can stick; data-k-sticky-page lets styles/sticky-page.css
 * clip instead while this page is on screen, so the bar and chips do stick.
 *
 * Data (AD-5, AD-6): the server sends the list, the admin's "Booking-page
 * order" and the vocabularies inside the page (lib/listingTherapists), the same
 * HTML for every visitor; without them the browser reads the list through
 * lib/api (useApi). Filtering is in the browser.
 *
 * Results of a search (1 Jan 2027 design, C14-C16; lib/filters/searchedFor): on a phone
 * the bar makes way for the search's own field (← and ×) and its heading, "Therapists
 * for anxiety". Nobody fits: NoOneFits, each filter with its ×.
 *
 * URL (EX-11, requirement 5): every applied filter and the search live in the
 * query string (lib/filters/listingUrl). The server HTML is the unfiltered
 * list; a filtered URL shows skeletons until the browser has applied it (the
 * page's inline script, listingState pendingScript). Each Apply writes the URL
 * with router.replace (no new history entry, no scroll).
 */

import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { track } from '@/analytics';
import { publicApi } from '@/lib/api/public';
import { useApi } from '@/lib/api/useApi';
import { applyTherapistOrder, orderFromList } from '@/lib/therapistOrder';
import { useHydrated } from '@/lib/useHydrated';
import { therapistSlug } from '@/lib/therapistSlug';
import { bookHref, profileHref, toListCard, withConcernTags } from '@/lib/therapistCards';
import { LISTING_PATH, listingHref, parseListingSearch } from '@/lib/filters/listingUrl';
import { matchesFilters, withConditions } from '@/lib/filters/therapistFilters';
import { setHomeFilters } from '@/lib/filters/homeFilters';
import { rememberSearch, searchFor, stillApplied, withoutSearch } from '@/lib/filters/searchedFor';
import { settleSelection, withValues } from '@/lib/filters/selection';
import { goBack } from '@/lib/clientJourney';
import { labelsOf, matchesSearch } from '@/lib/filters/searchMatch';
import { CrisisHelp, RotatingHint, TherapistSearch, appliesCrisis } from '@/components/composites/TherapistSearch';
import { fitsPick } from '@/components/composites/TherapistSearch/searchMatching';
import { TherapistFilters } from '@/components/composites/TherapistFilters';
import { StateBlock } from '@/components/composites/StateBlock';
import { TopBar } from '@/components/composites/TopBar';
import { Button } from '@/components/primitives/Button';
import { TherapistGrid } from '@/components/sections/TherapistGrid';
import { CardListSkeleton } from '@/components/skeletons/Skeletons';
import { SiteMenu } from '@/components/site/SiteMenu';
import { useFrameSession } from '@/components/site/useFrameSession';
import AuthModal from '@/components/features/login/AuthModal';
import { useBookingDraft } from '@/components/features/listing/ResumeBookingCard';
import { ResumeCard } from './ResumeCard';
import { NoOneFits } from './NoOneFits';
import { closeTo, partsOf } from './closeTo';
import { BATCH, PENDING_ATTR, buildPanes, eventValue, urlSelection } from './listingState';
import { useStuck } from '@/lib/useStuck';
import s from './Listing.module.css';

/** The page's one h1: today's text (kept for search engines), visually hidden (F6). */
export const LISTING_H1 = 'Find your malayali psychologist';
export const END_TEXT = 'That’s everyone for now';

/** The bar's laptop links on this page (Home's point at Home's own sections). */
const BAR_LINKS = [
  { href: LISTING_PATH, label: 'Find a therapist', route: true },
  { href: '/#how', label: 'How it works', route: true },
  { href: '/blog', label: 'Blog', route: true },
  { href: '/about-us', label: 'About Koott', route: true },
];

/** The order is refreshed in the browser past this age (its server copy lives a minute). */
const ORDER_STALE_MS = 2 * 60 * 1000;

const NO_URL = { selection: {}, query: '', concern: '', conditions: [] };

const listOf = (res) => res?.data?.psychologists || res?.psychologists || (Array.isArray(res?.data) ? res.data : null);

/**
 * Reports the URL's query string (useSearchParams: right on a client-side
 * navigation too, where window.location still shows the page left behind).
 * Inside its own Suspense, so only this reader waits for the browser: the
 * cards stay in the server HTML.
 */
function UrlReader({ onSearch }) {
  const search = useSearchParams().toString();
  useLayoutEffect(() => { onSearch(search); }, [search, onSearch]);
  return null;
}

export default function Listing({ initial = null }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const skinRef = useRef(null);
  const gridRef = useRef(null);
  const chipMarkRef = useRef(null);
  useStuck(chipMarkRef);

  /* ── data: the server's copy, else the browser's (lib/api useApi) ── */
  const serverList = Array.isArray(initial?.list) ? initial.list : null;
  const [orderStale] = useState(() => !initial?.order || (typeof window !== 'undefined' && Date.now() - (initial?.at || 0) > ORDER_STALE_MS));
  const listRead = useApi(serverList ? null : publicApi.therapists.all);
  const orderRead = useApi(hydrated && (!serverList || orderStale) ? publicApi.therapists.order : null, { list: 'booking' });
  const list = serverList || listOf(listRead.data);
  const order = useMemo(() => orderFromList(orderRead.data?.data?.order || initial?.order), [orderRead.data, initial?.order]);
  const waitingForOrder = !serverList && !orderRead.data && !orderRead.error;
  let status = 'ready';
  if (!list) status = listRead.error ? 'error' : 'loading';
  else if (waitingForOrder) status = 'loading';
  const rows = useMemo(() => (list ? applyTherapistOrder(list, order) : []), [list, order]);
  const cards = useMemo(() => withConditions(rows.map(toListCard), initial?.vocab), [rows, initial?.vocab]);
  const retry = useCallback(() => { listRead.mutate(); }, [listRead]);

  /* ── filters: the URL's until the visitor changes them ── */
  const panes = useMemo(() => buildPanes(cards, initial?.vocab), [cards, initial?.vocab]);
  const [urlSearch, setUrlSearch] = useState(null); // null until the browser has read the URL
  const fromUrl = useMemo(() => (urlSearch === null ? NO_URL : parseListingSearch(urlSearch)), [urlSearch]);
  const [own, setOwn] = useState(null); // { applied, query } once changed here
  const applied = useMemo(() => (own ? own.applied : urlSelection(fromUrl, panes, initial?.vocab)), [own, fromUrl, panes, initial?.vocab]);
  const query = own ? own.query : fromUrl.query;
  /* What was searched, when this list is a search's results (C14-C16). */
  const found = useMemo(() => (own || urlSearch !== null ? searchFor(applied, query) : null), [own, urlSearch, applied, query]);
  const searched = Boolean(found);
  // The bar comes or goes with it: the sticky band measures where it rests again.
  useEffect(() => { window.dispatchEvent(new Event('resize')); }, [searched]);

  // The inline script hid the grid for a filtered URL; the URL is applied now.
  useLayoutEffect(() => {
    if (urlSearch !== null) document.documentElement.removeAttribute(PENDING_ATTR);
  }, [urlSearch]);

  const writeUrl = useCallback((nextApplied, nextQuery) => {
    router.replace(listingHref(nextApplied, nextQuery), { scroll: false });
  }, [router]);

  const expertiseLabel = useMemo(() => labelsOf(panes.find((p) => p.id === 'expertise')?.options), [panes]);
  /* Who a selection finds, with the search; the filters ask it too ("Show N therapists"). */
  const find = useCallback((selection, words = query) => cards.filter((c) => {
    const availability = order?.availability?.get(String(c.id)) || null;
    return matchesFilters({ ...c, availability }, selection) && matchesSearch(c, words, expertiseLabel);
  }), [cards, order, query, expertiseLabel]);
  const visible = useMemo(() => find(applied), [find, applied]);
  const countOf = useCallback((selection) => find(selection).length, [find]);

  /* ── the first batch, then "Load more" (Q7: 12 a time) ── */
  const filterKey = listingHref(applied, query);
  const [shown, setShown] = useState(BATCH);
  const [shownFor, setShownFor] = useState(filterKey);
  if (shownFor !== filterKey) {
    setShownFor(filterKey);
    setShown(BATCH);
  }
  const focusFrom = useRef(null);
  useEffect(() => {
    if (focusFrom.current === null) return;
    const el = gridRef.current?.querySelector(`[data-grid-item="${focusFrom.current}"]`);
    focusFrom.current = null;
    el?.focus({ preventScroll: true });
  }, [shown]);
  const loadMore = () => {
    focusFrom.current = shown;
    setShown((n) => n + BATCH);
  };

  /* ── analytics: one list view per page view; one filter_applied per changed pane ── */
  const viewSent = useRef(false);
  useEffect(() => {
    if (status !== 'ready' || viewSent.current) return;
    viewSent.current = true;
    track('counsellor_list_view', { count: rows.length });
  }, [status, rows.length]);

  // TherapistFilters sends filter_applied and brings an active chip into view (D2.6).
  // What is chosen here is there on Home too: the filters stay for the visit.
  const keep = (nextApplied, nextQuery, nextFound = null) => {
    rememberSearch(nextApplied, nextQuery, nextFound && { ...nextFound, home: found?.home });
    setOwn({ applied: nextApplied, query: nextQuery });
    setHomeFilters(nextApplied);
    writeUrl(nextApplied, nextQuery);
  };
  /* The results stay a search's while what it asked for is still applied. */
  const foundAfter = (next, q = query) => {
    if (!found) return null;
    const left = stillApplied(found.applied, next);
    if (q || left.same) return found;
    return found.fits && Object.keys(left.applied).length
      ? { ...fitsPick(partsOf(left.applied, panes)).label, applied: left.applied } : null;
  };
  const applyFilters = (next) => keep(next, query, foundAfter(next));
  const removePart = ([key, value]) => {
    const next = withValues(applied, key, applied[key].filter((v) => v !== value));
    track('filter_applied', { filter: key, value: eventValue(next, key, panes) });
    applyFilters(next);
  };
  const pickNear = ({ selection }) => {
    Object.keys(applied).filter((key) => !selection[key]).forEach((key) => track('filter_applied', { filter: key, value: 'Any' }));
    keep(selection, '', found ? { ...fitsPick(partsOf(selection, panes)).label, applied: selection } : null);
  };
  const clearSearch = () => keep(withoutSearch(applied, found?.applied), '');
  const leaveSearch = () => {
    if (found?.home) goBack(router, '/');
    else clearSearch();
  };

  /* The search (D9.3): a pick in the search overlay. A concern or an expert is
     the filter, typed text the search (`applied` left out: the filters stay);
     the URL follows at once, as it did once typing paused. */
  const searchPicked = ({ applied: next, query: q = '', found: nextFound = null }) => {
    keep(next ? settleSelection(next) : applied, q, nextFound);
  };

  /* ── the bar's menu and login (the page draws its own bar: PageShell header="none") ── */
  const session = useFrameSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const logIn = () => {
    if (session.kind === 'client') router.push('/profile/sessions');
    else if (session.kind === 'staff') router.push(session.dashboard);
    else setLoginOpen(true);
  };

  /* ── "Resume your booking" (this browser's unfinished booking) ── */
  const booking = useBookingDraft();
  const showDraft = Boolean(booking.draft && rows.some((t) => therapistSlug(t) === booking.draft.slug));

  const pending = status === 'loading' || urlSearch === null;
  const items = withConcernTags(visible.slice(0, shown), panes).map((c) => ({
    therapist: c,
    nextAt: order?.nextAt?.get(String(c.id)) || null,
    slotsOnDay: order?.slotsOnDay?.get(String(c.id)) ?? null,
    profileHref: profileHref(c),
    bookHref: bookHref(c),
  }));

  let state = 'ready';
  if (status === 'error') state = 'error';
  else if (status === 'loading') state = 'loading';
  else if (urlSearch !== null && visible.length === 0) state = 'empty';
  /* Skeleton → content (D7a, MO2 gap 4): once skeletons have shown, the cards
     that replace them fade in (.km-fade, 200 ms, opacity only) instead of
     popping. Server-drawn cards, there from the first paint, never fade. */
  const [fadeIn, setFadeIn] = useState(false);
  if (state === 'loading' && !fadeIn) setFadeIn(true);

  return (
    <div className={s.root} data-searched={searched || undefined} data-no-fit={state === 'empty' || undefined}>
      <Suspense fallback={null}><UrlReader onSearch={setUrlSearch} /></Suspense>
      <div className={s.page} data-k-skin="dec12" ref={skinRef} data-listing="" data-k-sticky-page="">
        <TopBar
          className={s.bar}
          links={BAR_LINKS}
          onMenu={() => setMenuOpen(true)}
          onLogIn={logIn}
          signedInClient={session.kind === 'client'}
        />
        <h1 className={s.visuallyHidden}>{LISTING_H1}</h1>

        {/* Where the band rests (D7a, MO2 gap 8): once it has scrolled under the
            bar, useStuck sets data-stuck on it and its divider fades in (a laptop). */}
        <i className={s.stuckMark} ref={chipMarkRef} aria-hidden="true" />
        {/* The search and the one therapist filter (D2.6, shared with Home), sticky
            together under the bar (D11.5). The sheet portals into the scope, so it
            takes the 12 Dec look (story 1.6). */}
        <div className={s.finder}>
          <div className={s.search}>
            {/* The search pill opens the search overlay (D9.3, composites/TherapistSearch,
                shared with Home); a pick lands in the URL as the filters and `q` did. */}
            <TherapistSearch
              cards={cards}
              panes={panes}
              order={order}
              query={query}
              found={found && { ...found, title: state === 'empty' ? '' : found.title }}
              status={status}
              onRetry={retry}
              onBack={leaveSearch}
              onClear={clearSearch}
              hint={<RotatingHint />}
              onSubmit={searchPicked}
              getPortalContainer={() => skinRef.current}
              triggerClassName={s.searchField}
              textClassName={s.searchText}
              icon={(
                <svg className={s.searchIcon} viewBox="3.5 3.5 16 16" aria-hidden="true">
                  <path d="m17.5 17.5-2.9-2.9m1.57-3.77a5.33 5.33 0 1 1-10.67 0 5.33 5.33 0 0 1 10.67 0Z" />
                </svg>
              )}
            />
          </div>
          <TherapistFilters
            panes={panes}
            applied={applied}
            onApply={applyFilters}
            count={countOf}
            getPortalContainer={() => skinRef.current}
            className={s.chipRow}
          />
        </div>

        <section className={s.list} aria-label="Therapists" ref={gridRef}>
          {/* Suicide & self-harm prevention applied: the overlay's helpline card stays on top
              of the results, so the pick is never only a plain filter. */}
          {appliesCrisis(applied) ? <CrisisHelp className={s.help} /> : null}
          {/* Server HTML for a filtered URL: these until the browser has applied it. */}
          <div className={s.pendingOnly} aria-hidden="true"><CardListSkeleton count={3} /></div>
          <div className={s.results}>
            {state === 'empty' ? (
              <NoOneFits
                parts={partsOf(applied, panes)}
                query={query}
                near={closeTo(applied, query, panes, (sel, q) => find(sel, q).length)}
                onRemove={removePart}
                onRemoveQuery={() => keep(applied, '', found?.fits ? found : null)}
                onPick={pickNear}
              />
            ) : (
            <StateBlock
              state={state}
              skeleton={<div className={s.skeletons}><CardListSkeleton count={3} /></div>}
              busyLabel="Loading therapists"
              onRetry={retry}
            >
              <TherapistGrid
                className={fadeIn ? 'km-fade' : undefined}
                items={items}
                hintFirst
                lead={showDraft && !pending ? <ResumeCard {...booking} /> : null}
              />
              {visible.length > shown ? (
                <div className={s.more}>
                  <Button kind="quiet" onPress={loadMore}>Load more</Button>
                </div>
              ) : null}
              {visible.length > 0 && visible.length <= shown ? (
                <p className={s.end} data-listing-end="">{END_TEXT}</p>
              ) : null}
            </StateBlock>
            )}
          </div>
        </section>
      </div>

      <SiteMenu isOpen={menuOpen} onOpenChange={setMenuOpen} onLogIn={() => setLoginOpen(true)} />
      {loginOpen ? <AuthModal open={loginOpen} onClose={() => setLoginOpen(false)} /> : null}
    </div>
  );
}
