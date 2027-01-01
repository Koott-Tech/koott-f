'use client';

/**
 * TherapistSearch (composites, D9.3; 1 Jan 2027 design, Figma section C 11067:13955):
 * the one search Home and the listing both draw. The page keeps its own search pill
 * (a button, `triggerClassName`); tapping it slides the field up to the top and drops
 * a white sheet under it, over the dimmed page:
 *
 *   C2-C4    nothing typed: Recent, and three drifting rows of ideas
 *   C5-C11   suggestions while typing: topics, therapist types, therapists; endings for
 *            a topic ("anxiety at night"), a slip put right, and a card that opens them all
 *   C12      a sentence of filters, as chips that can be taken away
 *   C13      a long sentence: what it is about
 *   C17-C19  nothing found, offline, could not load
 *   C20      words of someone at risk: who to call, before anything else
 *
 * The words are in searchWords.js, the matching in searchMatching.js. A choice goes to
 * the page through `onSubmit({ applied, query, found })`: `applied` is the filters it
 * sets (left out for typed text, so the page keeps its own), `query` the typed text
 * (`q`), `found` how the results are headed ({ text, title, applied, fits? };
 * lib/filters/searchedFor). A therapist opens their profile.
 *
 * With `found` the pill is the results' field (C14-C16): ← (`onBack`), what was
 * searched, × (`onClear`, then an empty search), and the heading under it.
 *
 * Typed words never go to analytics (`search_used` carries their length), and words of
 * someone at risk are never saved or put in the URL.
 *
 * Behaviour: the keyboard opens with the field (focus is moved inside the tap), and goes
 * when the suggestions are scrolled; ←, Esc, a tap outside, a swipe up and Back close it
 * (sheetManager's history entry, lib/sheetHistory), and the page is as it was. ↓ and ↑
 * walk the suggestions. Reduced motion: no motion.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { track } from '@/analytics';
import { eventValue } from '@/components/composites/TherapistFilters/filterConfig';
import { UndoToast } from '@/components/composites/TherapistFilters/UndoToast';
import { KoottIcon } from '@/components/composites/FilterParts';
import { useModalDialog } from '@/components/primitives/Sheet/useModalDialog';
import { easeCss, ms, prefersReducedMotion, useMotionPresence } from '@/lib/motion';
import { useKeyboardInset } from '@/lib/useKeyboardInset';
import { cardWhenLabel } from '@/lib/nextAvailable';
import { profileHref } from '@/lib/therapistCards';
import { whatsappUrl } from '@/lib/contact';
import { NO_RESULTS_ICON } from '@/lib/filters/filterLook';
import { labelsOf, matchesSearch } from '@/lib/filters/searchMatch';
import { RotatingHint } from './RotatingHint';
import { SearchIdeas } from './SearchIdeas';
import { CareCard, CrisisHelp, CrisisNow, PartChip, PeopleCard, Photo, SearchRow, Svg, HELP_ICON } from './SearchParts';
import { readRecent, withRecent, writeRecent } from './searchSuggest';
import { ask, exactPick, facesOf, ideaRows, nothingPicks, sourcesOf, withoutPart } from './searchMatching';
import { entryOfPick, entryOfQuery, readEntry } from './recentSearches';
import { TRY_HINTS, TRY_LEAD } from './searchWords';
import parts from './SearchParts.module.css';
import s from './TherapistSearch.module.css';

export const FIELD_HINT = `${TRY_LEAD} ${TRY_HINTS[0]}`;
/** The pill's name: it opens with the words drawn on it (RotatingHint), so voice control finds it by them. */
export const PILL_NAME = 'Search for therapists, concerns, conditions, feelings or experts';
export const OFFLINE_ICON = '/design/koott/icon-offline.svg';
export const RECENT_CLEARED = 'Recent searches cleared';
/** Suggestions follow the typing after this pause (crisis help does not wait). */
export const PAUSE_MS = 150;
const HINT_MS = 2200; // Figma "Rolling hint"
const HOLD_MS = 500; // a long press on a recent search takes it away
const SWIPE = 48; // px up that close the sheet
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const onLine = {
  subscribe: (fn) => {
    window.addEventListener('online', fn);
    window.addEventListener('offline', fn);
    return () => { window.removeEventListener('online', fn); window.removeEventListener('offline', fn); };
  },
  now: () => navigator.onLine !== false,
};

/** One recent search: a tap opens it, a long press or Delete takes it away. */
function RecentChip({ entry, onPick, onRemove }) {
  const timer = useRef(0);
  const held = useRef(false);
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  let lead = <span className={s.recentWords}><Svg name="clock" size={16} /></span>;
  if (entry.kind === 'therapist') lead = <Photo src={entry.photo} name={entry.label} size={28} />;
  if (entry.kind === 'pick') lead = <KoottIcon src={entry.pick.icon} size={28} />;
  return (
    <button
      type="button"
      className={s.recent}
      aria-keyshortcuts="Delete"
      data-search-item=""
      onPointerDown={() => {
        held.current = false;
        stop();
        timer.current = setTimeout(() => { held.current = true; onRemove(); }, HOLD_MS);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); onRemove(); } }}
      onClick={() => { if (!held.current) onPick(); }}
    >
      {lead}
      {entry.label}
    </button>
  );
}

export function TherapistSearch({
  cards = [],
  panes = [],
  order = null,
  query = '',
  found = null,
  hint = '',
  status = 'ready',
  onRetry = null,
  onSubmit,
  onBack = null,
  onClear = null,
  getPortalContainer = null,
  triggerClassName,
  textClassName,
  icon = null,
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [asked, setAsked] = useState('');
  const [recent, setRecent] = useState([]);
  const [cleared, setCleared] = useState(null);
  const [ideasStopped, setIdeasStopped] = useState(false);
  const presence = useMotionPresence(open, ms.swap);
  // Drawn from the tap itself (useMotionPresence only catches up after it), so the
  // field exists to take focus inside the tap.
  const mounted = open || presence.mounted;
  const closing = !open && presence.closing;
  const online = useSyncExternalStore(onLine.subscribe, onLine.now, () => true);
  const triggerRef = useRef(null);
  const rootRef = useRef(null);
  const [root, setRoot] = useState(null); // the same element, for the Undo pill inside it
  const holdRoot = useCallback((el) => { rootRef.current = el; setRoot(el); }, []);
  const fieldRef = useRef(null);
  const inputRef = useRef(null);
  const bodyRef = useRef(null);
  const scrollY = useRef(0);
  const wasOpen = useRef(false);
  const touch = useRef(null);

  const availabilityOf = useCallback((c) => order?.availability?.get(String(c.id)) || null, [order]);
  const sources = useMemo(() => sourcesOf({ panes, cards, availabilityOf }), [panes, cards, availabilityOf]);
  const ideas = useMemo(() => ideaRows(sources), [sources]);
  const now = useMemo(() => ask(text, sources), [text, sources]);
  // Help does not wait for the typing to pause, and the ideas are back at once.
  const live = now.mode === 'crisis' || now.mode === 'idle' ? text : asked;
  const answer = useMemo(() => (live === text ? now : ask(live, sources)), [live, text, now, sources]);

  useEffect(() => {
    if (asked === text) return undefined;
    const t = setTimeout(() => setAsked(text), PAUSE_MS);
    return () => clearTimeout(t);
  }, [text, asked]);

  /* The pictures of the screens that show without a connection, fetched while there is one. */
  const offlineArt = useRef(null);
  useEffect(() => {
    if (!open || offlineArt.current) return;
    offlineArt.current = [OFFLINE_ICON, HELP_ICON].map((src) => { const img = new window.Image(); img.src = src; return img; });
  }, [open]);

  const close = useCallback(() => setOpen(false), []);

  // Esc, the focus trap, the page hidden from screen readers, one sheet at a time,
  // and Back closes it (sheetManager → lib/sheetHistory). Focus is ours to move.
  useModalDialog(rootRef, { isOpen: open, onClose: close, autoFocus: false, restoreFocus: false });
  // iOS: the keyboard covers the page; the sheet ends above it.
  useKeyboardInset({ enabled: open });

  /* Opening: inside the tap itself, so iOS and Android raise the keyboard. */
  const openWith = (words) => {
    scrollY.current = window.scrollY;
    flushSync(() => {
      setRecent(readRecent().map(readEntry).filter(Boolean));
      setText(words);
      setAsked(words);
      setCleared(null);
      setIdeasStopped(false);
      setOpen(true);
    });
    inputRef.current?.focus({ preventScroll: true });
  };

  /* The page underneath holds still while it is open. */
  useEffect(() => {
    if (!open) return undefined;
    const { body, documentElement: html } = document;
    const was = [body.style.overflow, html.style.overflow];
    body.style.overflow = 'hidden';
    html.style.overflow = 'hidden';
    return () => {
      body.style.overflow = was[0];
      html.style.overflow = was[1];
    };
  }, [open]);

  /* Closing: the page back where it was, focus back on the pill. */
  useEffect(() => {
    if (open) { wasOpen.current = true; return; }
    if (!wasOpen.current) return;
    wasOpen.current = false;
    if (Math.abs(window.scrollY - scrollY.current) > 1) window.scrollTo(0, scrollY.current);
    triggerRef.current?.focus({ preventScroll: true });
  }, [open]);

  /* The pill slides up into the field as the sheet drops (Figma: 0.4 s), and goes back
     into it, quicker. Transform only. */
  useIsoLayoutEffect(() => {
    if (!mounted || prefersReducedMotion()) return undefined;
    const field = fieldRef.current;
    const from = triggerRef.current?.getBoundingClientRect();
    if (!field?.animate || !from || !from.width) return undefined;
    const to = field.getBoundingClientRect();
    const at = `translate(${from.left - to.left}px, ${from.top - to.top}px)`;
    const frames = closing ? [{ transform: 'none' }, { transform: at }] : [{ transform: at }, { transform: 'none' }];
    const anim = field.animate(frames, {
      duration: closing ? ms.swap : ms.sheet, easing: closing ? easeCss.out : easeCss.drawer, fill: 'both',
    });
    return () => anim.cancel();
  }, [mounted, closing]);

  /* A sentence longer than the field shows its end, and fades where it is cut (C13). */
  const markCut = () => {
    const el = inputRef.current;
    if (el) el.toggleAttribute('data-cut', el.scrollLeft > 1);
  };
  useEffect(markCut, [text, open]);

  /* ── what is kept on this phone ── */
  const keepRecent = (next) => {
    writeRecent(next);
    setRecent(next);
  };
  const remember = (entry) => {
    if (readEntry(entry)) keepRecent(withRecent(readRecent().map(readEntry).filter(Boolean), entry));
  };

  /* ── choosing ── */
  const pick = (choice) => {
    for (const key of Object.keys(choice.applied)) track('filter_applied', { filter: key, value: eventValue(choice.applied, key, panes) });
    remember(entryOfPick(choice));
    close();
    onSubmit?.({ applied: choice.applied, query: '', found: { ...choice.label, applied: choice.applied } });
  };
  const openTherapist = (c) => {
    remember({ kind: 'therapist', id: String(c.id), label: c.name, photo: c.photo || null, href: profileHref(c) });
    close();
  };
  const search = (words) => {
    track('search_used', { length: words.length });
    remember(entryOfQuery(words));
    close();
    onSubmit?.({ query: words, found: { text: words, applied: {} } });
  };
  const openRecent = (r) => {
    if (r.kind === 'pick') { pick(r.pick); return; }
    if (r.kind === 'query') { search(r.label); return; }
    remember(r);
    close();
    if (r.href) router.push(r.href);
  };
  const removeRecent = (r) => {
    keepRecent(recent.filter((x) => x !== r));
    inputRef.current?.focus({ preventScroll: true });
  };
  const clearRecent = () => {
    setCleared(recent);
    keepRecent([]);
    inputRef.current?.focus({ preventScroll: true });
  };
  const undoClear = () => {
    keepRecent(cleared || []);
    setCleared(null);
    inputRef.current?.focus({ preventScroll: true });
  };
  const toastDone = useCallback(() => setCleared(null), []);

  const expertiseLabel = useMemo(() => labelsOf(panes.find((p) => p.id === 'expertise')?.options), [panes]);
  /* Enter: what the words say. Typed text that finds someone is the search (`q`), as
     before; otherwise the first suggestion. Nothing for a crisis: the help stays. */
  const enter = () => {
    const words = text.trim();
    if (now.mode === 'idle' || now.mode === 'crisis') return;
    setAsked(text);
    if (!online) return;
    if (now.mode === 'looking') { pick(now.pick); return; }
    const exact = exactPick(words, sources);
    if (exact) { pick(exact); return; }
    if (cards.some((c) => matchesSearch(c, words, expertiseLabel))) { search(words); return; }
    const first = now.rows?.find((r) => r.pick);
    if (first) { pick(first.pick); return; }
    const person = now.rows?.find((r) => r.card);
    if (person) { search(words); return; }
    track('search_used', { length: words.length });
  };

  /* ↓ and ↑ from the field through the suggestions. */
  const walk = (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = [...(bodyRef.current?.querySelectorAll('[data-search-item]') || [])];
    const at = items.indexOf(document.activeElement);
    if (at === -1 && document.activeElement !== inputRef.current) return;
    if (at === -1 && e.key === 'ArrowUp') return;
    e.preventDefault();
    const next = e.key === 'ArrowDown' ? items[at + 1] : items[at - 1] || inputRef.current;
    next?.focus();
  };

  /* Touch: scrolling the suggestions puts the keyboard away; a swipe up on the sheet
     (one with nothing more to scroll) closes it. */
  const onTouchStart = (e) => {
    const t = e.touches[0];
    const body = bodyRef.current;
    touch.current = e.touches.length === 1 ? {
      x: t.clientX, y: t.clientY,
      scrolls: Boolean(body?.contains(e.target)) && body.scrollHeight > body.clientHeight + 1,
    } : null;
  };
  const onTouchMove = (e) => {
    const from = touch.current;
    if (!from?.scrolls) return;
    if (Math.abs(e.touches[0].clientY - from.y) > 8 && document.activeElement === inputRef.current) inputRef.current.blur();
  };
  const onTouchEnd = (e) => {
    const from = touch.current;
    touch.current = null;
    const t = e.changedTouches[0];
    if (!from || from.scrolls || !t) return;
    const up = from.y - t.clientY;
    if (up > SWIPE && up > Math.abs(t.clientX - from.x) * 1.5) close();
  };

  /* ── what the sheet shows ── */
  const typed = live.trim();
  const faces = (choice) => facesOf(choice.applied, sources);
  const card = (c) => <PeopleCard title={c.title} faces={faces(c.pick)} onPress={() => pick(c.pick)} />;
  const roleOf = (c) => {
    const booked = availabilityOf(c)?.thisWeek === false ? order?.nextAt?.get(String(c.id)) : null;
    return booked ? `${c.role} · Next free ${cardWhenLabel(booked)}` : c.role;
  };

  let content = null;
  let said = ''; // for screen readers, after each pause
  if (answer.mode === 'idle') {
    content = (
      <div className={s.idle}>
        {recent.length > 0 ? (
          <section>
            <div className={s.head}>
              <h2 className={s.title}>Recent</h2>
              <button type="button" className={s.clearAll} onClick={clearRecent} aria-label="Clear recent searches">Clear</button>
            </div>
            <div className={s.recents}>
              {recent.map((r) => (
                <RecentChip key={`${r.kind}:${r.id}`} entry={r} onPick={() => openRecent(r)} onRemove={() => removeRecent(r)} />
              ))}
            </div>
          </section>
        ) : null}
        {ideas.length > 0 ? (
          <section>
            <h2 className={clsx(s.title, s.ideasTitle)}>Try searching for</h2>
            <SearchIdeas rows={ideas} stopped={ideasStopped} onStop={() => setIdeasStopped(true)} onPick={pick} />
          </section>
        ) : null}
      </div>
    );
  } else if (answer.mode === 'crisis') {
    content = <CrisisNow />;
    said = 'You don’t have to handle this alone. If you or someone near you is in danger, please call now.';
  } else if (!online) {
    said = 'You’re offline. We’ll search as soon as you’re back.';
    content = (
      <div className={s.state}>
        <KoottIcon src={OFFLINE_ICON} size={56} className={s.stateIcon} />
        <h2 className={s.stateTitle}>You’re offline</h2>
        <p className={s.stateText}>We’ll search as soon as you’re back.</p>
        <div className={s.actions}>
          <button type="button" className={parts.solid} onClick={() => { onRetry?.(); inputRef.current?.focus({ preventScroll: true }); }} data-search-item="">Try again</button>
        </div>
      </div>
    );
  } else if (status === 'error' && !cards.length) {
    said = 'That didn’t load. Please try once more.';
    content = (
      <div className={s.state}>
        <KoottIcon src={NO_RESULTS_ICON} size={56} className={s.stateIcon} />
        <h2 className={s.stateTitle}>That didn’t load</h2>
        <p className={s.stateText}>It’s us, not you. Please try once more.</p>
        <div className={s.actions}>
          <button type="button" className={parts.solid} onClick={() => onRetry?.()} data-search-item="">Try again</button>
          <a className={clsx(parts.outline, s.beside)} href={whatsappUrl()} target="_blank" rel="noopener noreferrer" data-search-item="">Ask our care team</a>
        </div>
      </div>
    );
  } else if (answer.mode === 'looking') {
    said = `Looking for someone who is ${answer.parts.map((p) => p.label).join(', ')}`;
    content = (
      <div className={s.looking}>
        <p className={s.lead}>Looking for someone who is</p>
        <div className={s.partsRow}>
          {answer.parts.map((p) => (
            <PartChip key={p.filter.join(':')} icon={p.icon} label={p.label}
              onRemove={() => {
                const rest = withoutPart(live, p);
                setText(rest);
                setAsked(rest);
                inputRef.current?.focus({ preventScroll: true });
              }} />
          ))}
        </div>
        {card({ title: 'See who fits', pick: answer.pick })}
      </div>
    );
  } else if (answer.mode === 'results') {
    said = `${answer.corrected ? `Showing ${answer.corrected}. ` : ''}${answer.rows.length} ${answer.rows.length === 1 ? 'suggestion' : 'suggestions'}`;
    content = (
      <div className={s.results}>
        {answer.crisis ? <CrisisHelp className={s.help} /> : null}
        {answer.endings ? (
          <div className={s.endings} role="group" aria-label={`More about ${answer.endings.name}`}>
            {answer.endings.list.map((more) => (
              <button key={more} type="button" className={s.ending} data-search-item=""
                onClick={() => {
                  const words = `${answer.endings.name} ${more}`;
                  setText(words);
                  setAsked(words);
                  inputRef.current?.focus({ preventScroll: true });
                }}>
                {answer.endings.name} <b>{more}</b>
              </button>
            ))}
          </div>
        ) : null}
        {answer.corrected ? <p className={s.showing}>Showing <b>{answer.corrected}</b></p> : null}
        {answer.rows.map((r) => (r.kind === 'therapist' ? (
          <SearchRow key={`t:${r.id}`} person={r.card} title={r.title} sub={roleOf(r.card)} query={typed} href={profileHref(r.card)} onPress={() => openTherapist(r.card)} />
        ) : (
          <SearchRow key={`${r.kind}:${r.id}`} icon={r.icon} title={r.title} sub={r.sub} query={typed} onPress={() => pick(r.pick)} />
        )))}
        {answer.card ? card(answer.card) : null}
      </div>
    );
  } else if (status === 'loading') {
    said = 'Loading therapists';
  } else {
    said = `Nothing for “${typed}”`;
    content = (
      <div className={s.state}>
        <KoottIcon src={NO_RESULTS_ICON} size={56} className={s.stateIcon} />
        <h2 className={s.stateTitle}>{`Nothing for “${typed}”`}</h2>
        <p className={s.stateText}>Try a feeling, or a therapist’s name.</p>
        <div className={s.offers}>
          {nothingPicks(sources).map((p) => (
            <button key={p.name} type="button" className={s.offer} onClick={() => pick(p)} data-search-item="">
              <KoottIcon src={p.icon} size={22} />
              {p.name}
            </button>
          ))}
        </div>
        <CareCard className={s.stateCare} title="Not sure what to search?" text="Our care team can point you." />
      </div>
    );
  }

  const overlay = mounted ? (
    <div
      ref={holdRoot}
      className={s.overlay}
      role="dialog"
      aria-modal="true"
      aria-label="Search therapists"
      data-closing={closing || undefined}
      data-search-overlay=""
      onKeyDown={walk}
    >
      <div className={s.dim} onClick={close} aria-hidden="true" />
      <div className={s.sheet} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
        <i className={s.paper} aria-hidden="true" />
        <form role="search" className={s.top} onSubmit={(e) => { e.preventDefault(); enter(); }}>
          <div className={s.field} ref={fieldRef}>
            <button type="button" className={s.back} aria-label="Close search" onClick={close}>
              <Svg name="field-back" size={44} />
            </button>
            <span className={s.inputBox}>
              <input
                ref={inputRef}
                type="search"
                className={clsx(s.input, 'ph-no-capture')}
                value={text}
                placeholder={FIELD_HINT}
                aria-label="Search for a therapist or a concern"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                onChange={(e) => setText(e.target.value)}
                onScroll={markCut}
              />
              {text ? null : <span className={s.rolling} aria-hidden="true"><RotatingHint lead={TRY_LEAD} words={TRY_HINTS} every={HINT_MS} /></span>}
            </span>
            {text ? (
              <button type="button" className={s.clear} aria-label="Clear search"
                onClick={() => { setText(''); setAsked(''); inputRef.current?.focus({ preventScroll: true }); }}>
                <Svg name="field-clear" size={28} />
              </button>
            ) : null}
          </div>
        </form>
        <div className={s.body} ref={bodyRef}>{content}</div>
        <i className={s.grip} aria-hidden="true" />
        <p className={s.srOnly} role="status">{said}</p>
      </div>
      {cleared?.length && open && root ? (
        <UndoToast text={RECENT_CLEARED} className={s.toast} onUndo={undoClear} onDone={toastDone} container={root} />
      ) : null}
    </div>
  ) : null;

  const container = mounted ? (getPortalContainer?.() || (typeof document !== 'undefined' ? document.body : null)) : null;
  const shown = found?.text || query;
  const trigger = (
    <button
      type="button"
      ref={triggerRef}
      className={found ? s.foundText : triggerClassName}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={shown ? `Search: ${shown}` : PILL_NAME}
      onClick={() => openWith(shown || '')}
      data-search-trigger=""
    >
      {found ? null : icon}
      <span className={found ? undefined : textClassName} data-empty={shown ? undefined : ''}>{shown || hint}</span>
    </button>
  );

  return (
    <>
      {found ? (
        <div className={s.found}>
          <div className={s.foundField}>
            <button type="button" className={s.back} aria-label="Back" onClick={onBack}><Svg name="field-back" size={44} /></button>
            {trigger}
            <button type="button" className={s.clear} aria-label="Clear search" onClick={() => { onClear?.(); openWith(''); }}>
              <Svg name="field-clear" size={28} />
            </button>
          </div>
          {found.title ? <h2 className={s.foundTitle}>{found.title}</h2> : null}
        </div>
      ) : trigger}
      {overlay && container ? createPortal(overlay, container) : null}
    </>
  );
}

export default TherapistSearch;
