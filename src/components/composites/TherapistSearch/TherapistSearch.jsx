'use client';

/**
 * TherapistSearch (composites, D9.3): the one search Home and the listing
 * (/book-malayali-psychologists) both draw. The page keeps its own search pill
 * (now a button, `triggerClassName`); tapping it opens a full-screen overlay,
 * like Airbnb's, built from Figma 10745:17164 "Search v2 · one field, white":
 *
 *   01 Search            nothing typed: Common concerns, Browse by expert
 *   06 Returning user    the same with "Recent" on top (this browser's picks)
 *   02 / 07 Typing       Concern(s) (by name or everyday word), Experts for it,
 *                        Expert(s) by name, Therapist(s) by name (frame 05)
 *   08 No match          a few concerns, then the care team
 *   09 Crisis words      the Tele MANAS helpline first, two experts below; the same
 *                        card tops results that offer Suicide & self-harm prevention
 *
 * A pick hands the page what to apply through `onSubmit({ applied, query })`,
 * the page's own filter state and URL (lib/filters/listingUrl), so URLs stay as
 * they were: a concern is the Concerns filter, an expert its role page's listing
 * link ({ qualification } or a search word), "All therapists" clears, typed text
 * with Enter is the search (`q`). `applied` is left out for typed text, so the
 * page keeps its filters as the old search field did. A therapist opens their
 * profile.
 *
 * Behaviour: the keyboard opens with the field (focus is moved inside the tap);
 * ← and Esc close it, and so does Back (sheetManager's history entry,
 * lib/sheetHistory); the page underneath holds still, and on close focus goes
 * back to the pill and the page is where it was. Motion (Figma's notes, motion
 * tokens): the pill grows into the field and the sections fade up 8 px, one
 * after another; it leaves quicker than it came. Reduced motion: no motion.
 *
 *   <TherapistSearch
 *     cards={cards} panes={panes} vocab={vocab}
 *     query={query} hint="Search for therapists"
 *     onSubmit={({ applied, query }) => …}
 *     getPortalContainer={() => skinRef.current}
 *     triggerClassName={s.search} textClassName={s.searchText} icon={<SearchGlyph />}
 *   />
 */

import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import clsx from 'clsx';
import { track } from '@/analytics';
import { useModalDialog } from '@/components/primitives/Sheet/useModalDialog';
import { easeCss, ms, prefersReducedMotion, useMotionPresence } from '@/lib/motion';
import { useKeyboardInset } from '@/lib/useKeyboardInset';
import { profileHref } from '@/lib/therapistCards';
import { TELE_MANAS_TEL, whatsappUrl } from '@/lib/contact';
import {
  COMMON_CONCERNS, NO_MATCH_CONCERNS, browseExperts, chipConcerns, concernsOf, expertsOf, highlight,
  norm, readRecent, suggest, withRecent, writeRecent,
} from './searchSuggest';
import s from './TherapistSearch.module.css';

export const FIELD_HINT = 'Search a concern, expert or name';
/** The pill's name: it opens with the words drawn on it (RotatingHint), so voice control finds it by them. */
export const PILL_NAME = 'Search for therapists, concerns, conditions, feelings or experts';
const ICON = '/design/search';
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** A Figma asset, drawn at its own size (the site's `img { height: auto }` needs inline sizes). */
function Svg({ name, size, w = size, h = size, className }) {
  return (
    <Image src={`${ICON}/${name}.svg`} alt="" width={w} height={h} unoptimized aria-hidden="true"
      className={className} style={{ width: w, height: h }} />
  );
}

/** An expert's shape (frame 01's tiles at 32, the rows' at 22). */
function Shape({ shape, size }) {
  if (shape === 'pill-amber') return <span className={s.pill} style={{ width: size, height: size * 0.6 }} aria-hidden="true" />;
  if (shape.startsWith('half-')) {
    return <span className={s.half} style={{ width: size, height: size }} aria-hidden="true"><Svg name={`shape-${shape}`} w={size} h={size / 2} /></span>;
  }
  return <Svg name={`shape-${shape}`} size={size} />;
}

/**
 * Frame 09's helpline card: in the overlay for crisis words and above results that offer a
 * crisis concern, and on the listing while that concern is applied (searchSuggest appliesCrisis).
 */
export function CrisisHelp({ className }) {
  return (
    <div className={clsx(s.crisisCard, className)} role="note">
      <h2 className={s.crisisTitle}>You don’t have to handle this alone</h2>
      <p className={s.crisisText}>If you or someone you know is at risk right now, please call the national Tele MANAS helpline.</p>
      <a className={s.call} href={TELE_MANAS_TEL}><Svg name="phone" size={18} />Call 1-800-891-4416</a>
    </div>
  );
}

function Photo({ src, name, size }) {
  if (!src) return <span className={s.initial} style={{ width: size, height: size }} aria-hidden="true">{(name || '?').charAt(0)}</span>;
  return (
    <Image src={src} alt="" width={size} height={size} unoptimized className={s.photo} style={{ width: size, height: size }} />
  );
}

function Marked({ text, query }) {
  return highlight(text, query).map((p, i) => (p.hit ? <b key={i}>{p.text}</b> : <Fragment key={i}>{p.text}</Fragment>));
}

function Row({ icon, title, sub, query, onPress, href }) {
  const body = (
    <>
      {icon}
      <span className={s.rowText}>
        <span className={s.rowTitle}><Marked text={title} query={query} /></span>
        {sub ? <span className={s.rowSub}>{sub}</span> : null}
      </span>
    </>
  );
  if (href) return <Link className={s.row} href={href} onClick={onPress}>{body}</Link>;
  return <button type="button" className={s.row} onClick={onPress}>{body}</button>;
}

const Head = ({ children }) => <p className={s.head}>{children}</p>;
const plural = (n, one, many) => (n === 1 ? one : many);
const lower = (v) => String(v || '').toLowerCase();

export function TherapistSearch({
  cards = [],
  panes = [],
  vocab = null,
  query = '',
  hint = '',
  onSubmit,
  getPortalContainer = null,
  triggerClassName,
  textClassName,
  icon = null,
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [recent, setRecent] = useState([]);
  const [entering, setEntering] = useState(false);
  const presence = useMotionPresence(open, ms.exit);
  // Drawn from the tap itself (useMotionPresence only catches up after it), so the
  // field exists to take focus inside the tap.
  const mounted = open || presence.mounted;
  const closing = !open && presence.closing;
  const triggerRef = useRef(null);
  const rootRef = useRef(null);
  const fieldRef = useRef(null);
  const inputRef = useRef(null);
  const scrollY = useRef(0);
  const wasOpen = useRef(false);

  const concerns = useMemo(() => concernsOf(panes, vocab || {}), [panes, vocab]);
  const experts = useMemo(() => expertsOf(), []);
  const answer = useMemo(() => suggest(text, { concerns, experts, cards }), [text, concerns, experts, cards]);
  const common = useMemo(() => chipConcerns(COMMON_CONCERNS, concerns), [concerns]);
  const offer = useMemo(() => chipConcerns(NO_MATCH_CONCERNS, concerns), [concerns]);
  const tiles = useMemo(() => browseExperts(experts, cards), [experts, cards]);

  const close = useCallback(() => setOpen(false), []);

  // Esc, the focus trap, the page hidden from screen readers, one sheet at a time,
  // and Back closes it (sheetManager → lib/sheetHistory). Focus is ours to move.
  useModalDialog(rootRef, { isOpen: open, onClose: close, autoFocus: false, restoreFocus: false });
  // iOS: the keyboard covers the page; the list keeps its end above it.
  useKeyboardInset({ enabled: open });

  /* Opening: inside the tap itself, so iOS and Android raise the keyboard. */
  const openSearch = () => {
    scrollY.current = window.scrollY;
    setRecent(readRecent());
    flushSync(() => {
      setText(query || '');
      setOpen(true);
      setEntering(!prefersReducedMotion());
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

  /* The pill grows into the field (Figma: 250 ms ease-out; the tokens' enter), and
     shrinks back into it on the way out. Transform only. */
  useIsoLayoutEffect(() => {
    if (!mounted || prefersReducedMotion()) return undefined;
    const field = fieldRef.current;
    const from = triggerRef.current?.getBoundingClientRect();
    if (!field?.animate || !from || !from.width) return undefined;
    const to = field.getBoundingClientRect();
    const sx = from.width / to.width;
    const sy = from.height / to.height;
    const scale = Math.abs(sx - 1) < 0.15 && Math.abs(sy - 1) < 0.15 ? ` scale(${sx}, ${sy})` : '';
    const at = `translate(${from.left - to.left}px, ${from.top - to.top}px)${scale}`;
    const frames = closing ? [{ transform: 'none' }, { transform: at }] : [{ transform: at }, { transform: 'none' }];
    const anim = field.animate(frames, {
      duration: closing ? ms.exit : ms.enter, easing: easeCss.out, fill: 'both',
    });
    return () => anim.cancel();
  }, [mounted, closing]);

  /* The sections fade up only as it opens; nothing moves while typing. */
  useEffect(() => {
    if (!entering) return undefined;
    const t = setTimeout(() => setEntering(false), ms.enter + ms.stagger * 4);
    return () => clearTimeout(t);
  }, [entering]);

  const remember = (entry) => {
    const next = withRecent(readRecent(), entry);
    writeRecent(next);
    setRecent(next);
  };

  /** Hand a pick to the page, and close. */
  const submit = (pick, entry = null) => {
    if (entry) remember(entry);
    close();
    onSubmit?.(pick);
  };
  const pickConcern = (concern, word = null) => {
    track('filter_applied', { filter: 'expertise', value: concern.label });
    submit({ applied: { expertise: [concern.value] }, query: '' }, { kind: 'concern', id: concern.value, label: word || concern.label });
  };
  const pickExpert = (e) => {
    if (e.pick.applied.qualification) track('filter_applied', { filter: 'qualification', value: e.label });
    submit(e.pick, { kind: 'expert', id: e.slug, label: e.label });
  };
  const pickTherapist = (c) => {
    remember({ kind: 'therapist', id: String(c.id), label: c.name, photo: c.photo || null, href: profileHref(c) });
    close();
  };
  const pickText = (value) => {
    const v = String(value || '').trim();
    if (!v) return;
    track('search_used', { length: v.length });
    submit({ query: v }, { kind: 'query', id: norm(v), label: v });
  };
  const pickRecent = (r) => {
    if (r.kind === 'therapist') {
      remember(r);
      close();
      if (r.href) router.push(r.href);
      return;
    }
    if (r.kind === 'concern') {
      const c = concerns.find((x) => x.value === r.id);
      if (c) { pickConcern(c, r.label); return; }
    }
    if (r.kind === 'expert') {
      const e = experts.find((x) => x.slug === r.id);
      if (e) { pickExpert(e); return; }
    }
    pickText(r.label);
  };
  const clearRecent = () => {
    writeRecent([]);
    setRecent([]);
    inputRef.current?.focus({ preventScroll: true });
  };

  const q = text.trim();
  let n = 0; // the sections' order, for the fade-up's stagger
  const section = (key, children, className) => (
    <section key={key} className={clsx(s.section, className)} style={{ '--i': n++ }}>{children}</section>
  );

  const expertRow = (e) => (
    <Row key={e.slug} query={q} title={e.label} sub={e.line} onPress={() => pickExpert(e)}
      icon={<span className={s.rowIcon}><Shape shape={e.shape} size={22} /></span>} />
  );
  const chip = (c, onPress, lead = null) => (
    <button key={c.key} type="button" className={clsx(s.chip, lead && s.chipLead)} onClick={onPress}>
      {lead}{c.label}
    </button>
  );

  let content;
  if (answer.mode === 'idle') {
    content = (
      <div className={s.idle}>
        {recent.length > 0 && section('recent', (
          <>
            <div className={s.sectionHead}>
              <h2 className={s.title}>Recent</h2>
              <button type="button" className={s.clearAll} onClick={clearRecent}>Clear</button>
            </div>
            <div className={s.chips}>
              {recent.map((r) => chip(
                { key: `${r.kind}:${r.id}`, label: r.label },
                () => pickRecent(r),
                r.kind === 'therapist' ? <Photo src={r.photo} name={r.label} size={22} /> : <Svg name="clock" size={16} />,
              ))}
            </div>
          </>
        ))}
        {common.length > 0 && section('concerns', (
          <>
            <h2 className={s.title}>Common concerns</h2>
            <div className={s.chips}>
              {common.map(({ word, concern }) => chip({ key: word, label: word }, () => pickConcern(concern, word)))}
            </div>
          </>
        ))}
        {section('experts', (
          <>
            <h2 className={s.title}>Browse by expert</h2>
            <div className={s.grid}>
              {tiles.map((e) => (
                <button key={e.slug} type="button" className={s.tile} onClick={() => pickExpert(e)}>
                  <span className={s.tileBox}><Shape shape={e.shape} size={32} /></span>
                  <span className={s.tileLabel}>{e.label}</span>
                </button>
              ))}
              <button type="button" className={s.tile} onClick={() => submit({ applied: {}, query: '' })}>
                <span className={s.tileBox}><Svg name="arrow-right" size={24} /></span>
                <span className={s.tileLabel}>All therapists</span>
              </button>
            </div>
          </>
        ))}
      </div>
    );
  } else if (answer.mode === 'crisis') {
    content = (
      <div className={s.crisis}>
        {section('help', <CrisisHelp />)}
        {answer.experts.length > 0 && section('talk', (
          <>
            <p className={clsx(s.head, s.headTight)}>Talk to someone at Koott</p>
            {answer.experts.map(expertRow)}
          </>
        ), s.crisisList)}
      </div>
    );
  } else if (answer.mode === 'none') {
    content = (
      <div className={s.none}>
        {section('none', (
          <>
            <h2 className={s.noneTitle}>{`No matches for “${q}”`}</h2>
            <p className={s.noneText}>Try a feeling or a concern instead.</p>
            {offer.length > 0 && (
              <div className={s.noneChips}>
                {offer.map(({ word, concern }) => chip({ key: word, label: word }, () => pickConcern(concern, word)))}
              </div>
            )}
            <span className={s.noneGap} aria-hidden="true" />
            <div className={s.care}>
              <span className={s.careText}>
                <span className={s.careTitle}>Not sure who to choose?</span>
                <span className={s.careSub}>Ask our care team</span>
              </span>
              <a className={s.careLink} href={whatsappUrl()} target="_blank" rel="noopener noreferrer">Let’s chat</a>
            </div>
          </>
        ))}
      </div>
    );
  } else {
    const { concerns: found, concernFor, expertsFor, experts: named, therapists, crisis } = answer;
    content = (
      <div className={s.results}>
        {crisis && section('help', <CrisisHelp />, s.resultsHelp)}
        {found.length > 0 && section('concerns', (
          <>
            <Head>{plural(found.length, 'Concern', 'Concerns')}</Head>
            {found.map((c) => (
              <Row key={c.value} query={q} title={c.label}
                sub={c.by === 'word' ? `Matches “${q}”` : `Therapists who help with ${lower(c.label)}`}
                onPress={() => pickConcern(c)}
                icon={<span className={s.rowIcon}><Svg name="search-sm" size={20} /></span>} />
            ))}
          </>
        ))}
        {concernFor && expertsFor.length > 0 && section('for', (
          <>
            <Head>{`Experts for ${lower(concernFor.label)}`}</Head>
            {expertsFor.map(expertRow)}
          </>
        ))}
        {named.length > 0 && section('named', (
          <>
            <Head>{plural(named.length, 'Expert', 'Experts')}</Head>
            {named.map(expertRow)}
          </>
        ))}
        {therapists.length > 0 && section('therapists', (
          <>
            <Head>{plural(therapists.length, 'Therapist', 'Therapists')}</Head>
            {therapists.map((c) => (
              <Row key={c.id} query={q} title={c.name} sub={c.role} href={profileHref(c)}
                onPress={() => pickTherapist(c)}
                icon={<Photo src={c.photo} name={c.name} size={44} />} />
            ))}
          </>
        ))}
      </div>
    );
  }

  const overlay = mounted ? (
    <div
      ref={rootRef}
      className={s.overlay}
      role="dialog"
      aria-modal="true"
      aria-label="Search therapists"
      data-closing={closing || undefined}
      data-entering={entering || undefined}
      data-search-overlay=""
    >
      <div className={s.inner}>
        <form className={s.top} role="search" onSubmit={(e) => { e.preventDefault(); pickText(text); }}>
          <div className={s.field} ref={fieldRef}>
            <button type="button" className={s.back} aria-label="Close search" onClick={close}>
              <Svg name="back" size={20} />
            </button>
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
            />
            {text ? (
              <button type="button" className={s.clear} aria-label="Clear search"
                onClick={() => { setText(''); inputRef.current?.focus({ preventScroll: true }); }}>
                <Svg name="clear" size={18} />
              </button>
            ) : null}
          </div>
        </form>
        <div className={s.body}>{content}</div>
      </div>
    </div>
  ) : null;

  const container = mounted ? (getPortalContainer?.() || (typeof document !== 'undefined' ? document.body : null)) : null;

  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        className={triggerClassName}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={query ? `Search: ${query}` : PILL_NAME}
        onClick={openSearch}
        data-search-trigger=""
      >
        {icon}
        <span className={textClassName} data-empty={query ? undefined : ''}>{query || hint}</span>
      </button>
      {overlay && container ? createPortal(overlay, container) : null}
    </>
  );
}

export default TherapistSearch;
