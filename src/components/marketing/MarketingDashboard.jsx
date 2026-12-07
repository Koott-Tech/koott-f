'use client';

/**
 * The old marketing dashboard, now only at /marketing/sections (not in the
 * nav): it holds the analytics sections not yet built as their own pages
 * (admin redesign S7.2 wave 3) — Real-time, Live feed, Reports (and each
 * report), Bookings & slots and Edit pages. Highlights (/marketing) and
 * Traffic (/marketing/traffic) are kit pages now
 * (src/components/admin/marketing/); their tabs here are links to them.
 *
 * ?section= opens a section: reports, ops, pages, live, report:<name>. The
 * date range and data environment are the analytics pages' shared choice
 * (src/components/admin/marketing/analyticsRange.js): read from the URL or
 * the session, and remembered for the session when changed here.
 *
 * It renders as page content inside the admin shell (AdminShell
 * area="marketing"). /dev/marketing-preview still uses MARKETING_CSS.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { N } from './ui';
import { REPORTS, REPORT_CSS, ReportsList, ReportView } from './MarketingReports';
import ContentPages, { CONTENT_CSS } from './ContentPages';
import Operations, { OPERATIONS_CSS } from './Operations';
import { COMPARISONS, istToday, presets, rangeLabel, resolve } from './dateRange';
import { ago, liveMeta, liveText } from './liveText';
import { marketingRequest } from '@/components/admin/marketing/marketingApi';
import { DEFAULT_RANGE, parseRange, readStoredRange, storeRange, withRange } from '@/components/admin/marketing/analyticsRange';

/* ------------------------------------------------------------ live */

/** Polls /live every 10 s while the tab is visible, for the corner feed. */
function useLive(env, request, enabled) {
  const [state, setState] = useState({ activeNow: 0, feed: [], fresh: [] });
  const cursor = useRef(0); const primed = useRef(false);
  useEffect(() => {
    if (!enabled) return undefined;
    cursor.current = 0; primed.current = false; setState({ activeNow: 0, feed: [], fresh: [] });
    let stop = false;
    const poll = async () => {
      if (stop || document.visibilityState !== 'visible') return;
      try {
        const j = await request(`live?env=${env}${cursor.current ? `&after=${cursor.current}` : ''}`);
        const { activeNow, events } = j.data;
        if (events.length) cursor.current = Math.max(cursor.current, ...events.map((e) => e.id));
        setState((s) => ({ activeNow, feed: [...events, ...s.feed].slice(0, 20), fresh: primed.current ? events.slice(0, 3) : [] }));
        primed.current = true;
      } catch (_) { /* best effort */ }
    };
    poll();
    const id = setInterval(poll, 10000);
    const onVis = () => { if (document.visibilityState === 'visible') poll(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { stop = true; clearInterval(id); document.removeEventListener('visibilitychange', onVis); };
  }, [env, request, enabled]);
  return state;
}

function LiveCorner({ live, open, setOpen }) {
  const [toasts, setToasts] = useState([]);
  const [muted, setMuted] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => { try { setMuted(localStorage.getItem('koott-mk-live-muted') === '1'); } catch (_) { /* ignore */ } }, []);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 15000); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (!live.fresh.length) return;
    const add = live.fresh.map((e) => ({ ...e, key: `${e.id}-${Date.now()}` }));
    setToasts((t) => [...add, ...t].slice(0, 3));
    add.forEach((e) => setTimeout(() => setToasts((t) => t.filter((x) => x.key !== e.key)), 6000));
  }, [live.fresh]);
  const toggleMute = () => setMuted((m) => { try { localStorage.setItem('koott-mk-live-muted', m ? '0' : '1'); } catch (_) { /* ignore */ } return !m; });
  return (
    <div className="wx-live" aria-live="polite">
      {!muted && !open && toasts.map((e) => (
        <div key={e.key} className={`wx-toast is-${e.name === 'booking_completed' ? 'good' : /failed/.test(e.name) ? 'bad' : 'plain'}`}>
          <span className="wx-livedot" /><div><b>{liveText(e)}</b><small>{liveMeta(e) || 'Just now'}</small></div>
        </div>
      ))}
      {open && (
        <div className="wx-live-panel" role="dialog" aria-label="Real-time activity">
          <div className="wx-live-head"><b>Real-time activity</b><button type="button" className="wx-link" onClick={toggleMute}>{muted ? 'Turn pop-ups on' : 'Mute pop-ups'}</button><button type="button" className="wx-x" aria-label="Close" onClick={() => setOpen(false)}>×</button></div>
          {live.feed.length ? (
            <ul>{live.feed.map((e) => <li key={e.id}><span className="wx-livedot" /><div><b>{liveText(e)}</b><small>{[liveMeta(e), ago(e.at)].filter(Boolean).join(' · ')}</small></div></li>)}</ul>
          ) : <p className="wx-empty">No activity in the last 24 hours.</p>}
        </div>
      )}
      <button type="button" className="wx-live-pill" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className={`wx-beacon${live.activeNow ? ' is-on' : ''}`} />{live.activeNow ? `${N(live.activeNow)} live visitor${live.activeNow === 1 ? '' : 's'}` : 'No live visitors'}{muted && ' · muted'}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------ range */

/** The selection is the analytics pages' shared one (see analyticsRange.js). */
/** Presets, a custom range, and what to compare against — used by every page. */
function DateRange({ sel, dates, today, onChange }) {
  const opts = presets(today);
  const current = opts.find((o) => o.k === sel.preset) || opts[3];
  return (
    <div className="wx-daterange">
      <select
        value={sel.preset}
        onChange={(e) => onChange({ ...sel, preset: e.target.value, from: dates.from, to: dates.to })}
        aria-label="Date range"
      >
        {opts.map((o) => (
          <option key={o.k} value={o.k}>
            {o.label}{o.from ? ` (${rangeLabel(o.from, o.to)})` : ''}
          </option>
        ))}
      </select>
      {sel.preset === 'custom' && (
        <span className="wx-dates">
          <input type="date" value={sel.from || dates.from} max={today} onChange={(e) => onChange({ ...sel, from: e.target.value })} aria-label="From" />
          <em>to</em>
          <input type="date" value={sel.to || dates.to} max={today} onChange={(e) => onChange({ ...sel, to: e.target.value })} aria-label="To" />
        </span>
      )}
      <select value={sel.compare} onChange={(e) => onChange({ ...sel, compare: e.target.value })} aria-label="Comparison">
        {COMPARISONS.map((c) => <option key={c.k} value={c.k}>{c.label}</option>)}
      </select>
      {current?.partial && <span className="wx-muted" title="Today is still running, so it holds part of a day.">Includes today</span>}
    </div>
  );
}

/**
 * The sections, as in-page tabs. Highlights and Traffic are their own pages
 * (links); the rest become pages in S7.2 wave 3 (planned in src/lib/admin/nav.js).
 */
const AREA_TABS = [
  { k: 'highlights', label: 'Highlights', href: '/marketing' },
  { k: 'report:realtime', label: 'Real-time' },
  { k: 'live', label: 'Live feed' },
  { k: 'traffic', label: 'Traffic', href: '/marketing/traffic' },
  { k: 'reports', label: 'Reports' },
  { k: 'ops', label: 'Bookings & slots' },
  { k: 'pages', label: 'Edit pages' },
];

const validSection = (p) => ['reports', 'ops', 'pages'].includes(p) || REPORTS.some((r) => `report:${r.k}` === p);

/** The shared range ({ range, compare, from, to, env }) as this file's { preset, … } + env. */
const toOld = (r) => ({ sel: { preset: r.range, compare: r.compare, from: r.from, to: r.to }, env: r.env });

export default function MarketingDashboard() {
  const [meta, setMeta] = useState(null);
  const [notReady, setNotReady] = useState(null);
  const [page, setPage] = useState('reports');
  const [sel, setSel] = useState(() => toOld(DEFAULT_RANGE).sel);
  const [env, setEnv] = useState('production');
  const [error, setError] = useState('');
  const [liveOpen, setLiveOpen] = useState(false);
  const loaded = useRef(false);

  const request = useCallback((path, opts) => marketingRequest(path, opts), []);

  // The section comes from ?section= (links from Highlights and Traffic), else
  // the last one opened here; the range from the URL, else the session.
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const section = qs.get('section');
    if (section === 'live') setLiveOpen(true);
    if (validSection(section)) setPage(section);
    else {
      try {
        const stored = JSON.parse(localStorage.getItem('koott-mk2') || '{}');
        if (validSection(stored.page)) setPage(stored.page);
      } catch (_) { /* ignore */ }
    }
    const shared = parseRange(qs) || readStoredRange();
    if (shared) { const o = toOld(shared); setSel(o.sel); setEnv(o.env); }
    loaded.current = true;
  }, []);
  useEffect(() => {
    if (!loaded.current) return;
    try { localStorage.setItem('koott-mk2', JSON.stringify({ page })); } catch (_) { /* ignore */ }
  }, [page]);
  useEffect(() => {
    if (!loaded.current) return;
    storeRange({ range: sel.preset, compare: sel.compare, from: sel.from, to: sel.to, env });
  }, [sel, env]);

  useEffect(() => {
    request('meta').then((j) => setMeta(j.data)).catch((e) => (e.notReady ? setNotReady(e.message) : setError(e.message)));
  }, [request]);

  const today = meta?.today || istToday();
  const dates = useMemo(() => resolve(sel, today), [sel, today]);
  const shared = { range: sel.preset, compare: sel.compare, from: dates.from, to: dates.to, env };

  const live = useLive(env, request, !!meta && !notReady);
  const envs = meta?.environments || {};
  const envOptions = ['production', 'staging', 'development'].filter((e) => e === 'production' || envs[e] > 0);
  const reportName = page.startsWith('report:') ? page.slice(7) : null;
  const openReport = useCallback((name) => { setPage(`report:${name}`); window.scrollTo(0, 0); }, []);
  const title = page === 'reports' ? 'All Reports'
    : page === 'pages' ? 'Edit Pages'
    : 'Bookings & Slots';
  const isReports = page === 'reports' || !!reportName;
  const rangeSelect = <DateRange sel={sel} dates={dates} today={today} onChange={setSel} />;

  return (
    <div className="wx wx-inshell">
      <style dangerouslySetInnerHTML={{ __html: MARKETING_CSS + REPORT_CSS + CONTENT_CSS + OPERATIONS_CSS }} />
      <div className="wx-main">
        <nav className="wx-tabs" aria-label="Analytics sections">
          {AREA_TABS.map((t) => {
            if (t.href) return <Link key={t.k} href={withRange(t.href, shared)}>{t.label}</Link>;
            const current = t.k === 'live' ? liveOpen
              : t.k === 'reports' ? isReports && page !== 'report:realtime'
              : page === t.k;
            const onClick = t.k === 'live' ? () => setLiveOpen((o) => !o)
              : t.k === 'report:realtime' ? () => openReport('realtime')
              : () => setPage(t.k);
            return (
              <button key={t.k} type="button" aria-current={current && t.k !== 'live' ? 'page' : undefined} aria-pressed={t.k === 'live' ? liveOpen : undefined} onClick={onClick}>
                {t.label}
              </button>
            );
          })}
        </nav>
        {!reportName && <div className="wx-head">
          {/* The shell's top bar holds the page's h1. */}
          <div><h2>{title}</h2></div>
          {envOptions.length > 1 && (
            <label className="wx-env">Data
              <select value={env} onChange={(e) => setEnv(e.target.value)}>{envOptions.map((e) => <option key={e} value={e}>{e[0].toUpperCase() + e.slice(1)}</option>)}</select>
            </label>
          )}
        </div>}
        {env !== 'production' && page !== 'pages' && page !== 'ops' && <div className="wx-banner">Showing <b>{env}</b> data (test traffic), not the live site.</div>}

        {page === 'ops' ? <Operations request={request} dates={dates} rangeControl={rangeSelect} />
          : page === 'pages' ? <ContentPages />
          : notReady ? (
          <div className="wx-card"><b>Almost there</b><p>{notReady}</p></div>
        ) : error ? (
          <div className="wx-card"><b>Couldn’t load this report</b><p>{error}</p></div>
        ) : page === 'reports' ? <ReportsList open={openReport} />
          : reportName ? (meta ? <ReportView key={reportName} name={reportName} request={request} dates={dates} env={env} rangeControl={rangeSelect} goAll={() => setPage('reports')} /> : <p className="wx-empty">Loading…</p>)
          : <p className="wx-empty">Loading…</p>}
      </div>
      {meta && !notReady && <LiveCorner live={live} open={liveOpen} setOpen={setLiveOpen} />}
    </div>
  );
}

export const MARKETING_CSS = `
.wx-col-report{float:right;font-weight:400}
.wx-section-links{display:flex;gap:8px;flex-wrap:wrap}
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Poppins:wght@600;700&display=swap');
.wx{display:grid;grid-template-columns:220px minmax(0,1fr);min-height:100vh;background:var(--color-neutral-200);color:var(--color-text-primary);font-family:'Inter',ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;font-size:14px;line-height:1.45}
.wx *{box-sizing:border-box}
.wx h1,.wx h2,.wx h3,.wx h4{font-family:inherit!important;letter-spacing:0!important;color:var(--color-text-primary)!important;margin:0!important}
.wx button,.wx select{font:inherit;color:inherit}
.wx-side{background:var(--color-accent-950);color:var(--color-accent-200);position:sticky;top:0;height:100vh;padding:14px 10px;display:flex;flex-direction:column}
.wx-brand{display:flex;gap:10px;align-items:center;padding:4px 8px 16px}
.wx-mk{width:30px;height:30px;border-radius:7px;background:var(--color-accent-700);color:var(--color-white)!important;display:grid;place-items:center;font-weight:700}
.wx-brand b{color:var(--color-white);display:block}
.wx-brand small{color:var(--color-neutral-400)}
.wx-navgrp{font-size:13px;color:var(--color-neutral-200);padding:8px 10px 6px;font-weight:600}
.wx-side nav button{display:block;width:100%;text-align:left;background:none;border:0;color:var(--color-accent-200);padding:6px 10px 6px 26px;border-radius:6px;cursor:pointer;font-size:13px}
.wx-side nav button:hover{background:var(--color-accent-900)}
.wx-side nav button[aria-current="page"]{background:var(--color-accent-800);color:var(--color-white)}
.wx-side nav a.wx-navlink{display:block;width:100%;text-align:left;color:var(--color-accent-200);padding:6px 10px 6px 26px;border-radius:6px;font-size:13px;text-decoration:none}
.wx-side nav a.wx-navlink:hover{background:var(--color-accent-900);color:var(--color-white)}
.wx-who{margin-top:auto;border-top:1px solid var(--color-accent-800);padding:12px 10px 4px;display:grid;gap:2px;font-size:12.5px}
.wx-who b{color:var(--color-white);overflow:hidden;text-overflow:ellipsis}
.wx-who small{color:var(--color-neutral-400)}
.wx-who button{justify-self:start;margin-top:6px;background:var(--color-accent-900);border:0;border-radius:6px;padding:4px 10px;color:var(--color-accent-200);cursor:pointer}
.wx-main{min-width:0;padding:24px 28px 80px;max-width:1600px}
.wx-dock{display:flex;justify-content:flex-end;margin:-12px -8px 4px}
.wx-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
.wx-head h1,.wx-head h2{font-size:28px!important;font-weight:700!important;line-height:1.2!important}
.wx-head p{margin:2px 0 0;color:var(--color-text-secondary)}
.wx-env{display:flex;gap:6px;align-items:center;font-size:12.5px;color:var(--color-text-secondary)}
.wx-env select,.wx-range select{background:var(--color-white);border:1px solid var(--color-neutral-300);border-radius:6px;padding:6px 10px;font-size:13.5px}
.wx-range{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:18px 0 14px;color:var(--color-text-secondary)}
.wx-banner{background:var(--color-amber-50);border-radius:6px;padding:8px 12px;margin-bottom:14px;font-size:13px}
.wx-card,.wx-section{background:var(--color-white);border-radius:8px;box-shadow:0 1px 2px rgba(22,45,61,.06),0 0 0 1px rgba(22,45,61,.04)}
.wx-daterange{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.wx-daterange select{background:var(--color-white);border:1px solid var(--color-neutral-300);border-radius:18px;padding:6px 12px;font-size:13.5px;max-width:100%}
.wx-dates{display:inline-flex;align-items:center;gap:6px}
.wx-dates input{border:1px solid var(--color-neutral-300);border-radius:18px;padding:5px 10px;font:inherit;font-size:13.5px;background:var(--color-white)}
.wx-dates em{font-style:normal;color:var(--color-text-secondary);font-size:13px}
.wx-card{padding:16px 18px}
.wx-card p{margin:6px 0 0}
.wx-section{margin-bottom:16px}
.wx-section-head{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;border-bottom:1px solid var(--color-neutral-200)}
.wx-section-head h2{font-size:17px!important;font-weight:700!important}
.wx-h2-sm{font-size:14px!important}
.wx-section-body{padding:16px 18px}
.wx-btn{background:var(--color-accent-700);color:var(--color-white)!important;border:0;border-radius:18px;padding:6px 14px;font-size:12.5px;font-weight:600;cursor:pointer}
.wx-link{background:none;border:0;color:var(--color-accent-700);padding:0;cursor:pointer;font-size:12.5px}
.wx-muted{color:var(--color-text-tertiary);font-size:12px}
.wx-empty{color:var(--color-text-tertiary);font-size:13px;margin:6px 0}
.wx-chg{font-size:11.5px;font-weight:600;white-space:nowrap}
.wx-chg.is-up{color:var(--color-green-600)}.wx-chg.is-down{color:var(--color-text-error-primary)}.wx-chg.is-flat{color:var(--color-text-tertiary)}
.wx-toprow{display:grid;grid-template-columns:1fr 2fr;gap:16px;margin-bottom:16px}
.wx-livecard{display:grid;gap:10px;align-content:start}
.wx-livecard-head{display:flex;align-items:center;gap:8px;font-weight:600}
.wx-livecard-box{border:1px solid var(--color-neutral-200);border-radius:6px;padding:10px 12px;font-size:13px;min-height:42px}
.wx-livecard .wx-link{justify-self:start}
.wx-ask-head{font-weight:600;display:flex;gap:8px;align-items:center}
.wx-soon{font-size:10.5px;font-weight:700;text-transform:uppercase;color:var(--color-text-tertiary);border:1px solid var(--color-neutral-300);border-radius:999px;padding:0 7px}
.wx-ask-input{margin:12px 0;background:var(--color-accent-50);border-radius:6px;padding:10px 12px;color:var(--color-text-tertiary)}
.wx-ask-chips{display:flex;gap:8px;overflow:hidden}
.wx-ask-chips span{white-space:nowrap;border:1px solid var(--color-neutral-300);border-radius:6px;padding:6px 10px;font-size:12.5px;color:var(--color-text-secondary)}
.wx-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;padding:14px 18px 18px}
.wx-kpi{border:1px solid var(--color-neutral-200);border-radius:6px;padding:10px 12px}
.wx-kpi-t{font-size:12.5px;color:var(--color-text-primary)}
.wx-kpi-row{display:flex;align-items:center;gap:8px}
.wx-kpi-row b{font-size:20px;font-weight:700}
.wx-kpi small{color:var(--color-text-secondary);font-size:12px}
.wx-spark{width:64px;height:20px;margin-left:auto}
.wx-cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
.wx-col{padding:0 18px;min-width:0}
.wx-col+.wx-col{border-left:1px solid var(--color-neutral-200)}
.wx-col:first-child{padding-left:0}.wx-col:last-child{padding-right:0}
.wx-col h3{font-size:13.5px!important;font-weight:600!important;margin-bottom:12px!important;display:flex;gap:6px;align-items:center}
.wx-info{color:var(--color-accent-700);font-size:12px;cursor:help}
.wx-center{text-align:center;display:grid;place-items:center;align-content:center;gap:6px;padding:10px 18px}
.wx-center p{margin:0;color:var(--color-text-secondary);font-size:13px;max-width:34ch}
.wx-lock{font-size:30px}
.wx-item{display:flex;align-items:center;gap:10px;padding:8px 0}
.wx-item-img{width:34px;height:34px;border-radius:50%;object-fit:cover;flex:none}
.wx-item-ph{display:grid;place-items:center;background:var(--color-accent-50);color:var(--color-accent-700);font-weight:700;width:34px;height:34px;border-radius:50%;flex:none}
.wx-item-txt{flex:1;min-width:0}
.wx-item-txt b{display:block;font-weight:500;font-size:13px}
.wx-item-txt small{color:var(--color-text-tertiary)}
.wx-item > b{font-size:13px}
.wx-barlist{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}
.wx-bl-top{display:flex;align-items:center;gap:8px;font-size:13px}
.wx-bl-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--color-accent-700)}
.wx-bl-top b{font-weight:600}
.wx-bl-track{height:4px;background:var(--color-neutral-200);border-radius:2px;margin-top:5px;overflow:hidden}
.wx-bl-track span{display:block;height:100%;background:var(--color-accent-700);border-radius:2px}
.wx-traffic .wx-bl-label{color:var(--color-text-primary)}
.wx-chart{position:relative;width:100%;min-width:0}
.wx-chart svg{display:block;max-width:100%;height:auto}
.wx-chart svg{display:block}
.wx-keys{display:flex;gap:16px;font-size:12px;color:var(--color-text-secondary);margin-top:6px}
.wx-keys i{display:inline-block;width:14px;height:2px;background:var(--color-accent-700);vertical-align:middle;margin-right:6px}
.wx-keys i.is-prev{background:repeating-linear-gradient(90deg,var(--color-accent-300) 0 4px,transparent 4px 7px)}
.wx-tip{position:fixed;z-index:90;pointer-events:none;background:var(--color-text-primary);color:var(--color-white);border-radius:6px;padding:7px 10px;font-size:12px;max-width:240px}
.wx-tip b{display:block}
.wx-map{position:relative;width:100%;min-width:0}
.wx-map svg{display:block;max-width:100%;height:auto}
.wx-eng{display:grid}
.wx-eng div{display:flex;align-items:center;gap:8px;padding:12px 0;border-bottom:1px solid var(--color-neutral-200);font-size:13px}
.wx-eng div:last-child{border-bottom:0}
.wx-eng span:first-child{flex:1}
.wx-btnrow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;font-size:13px}
.wx-btnrow small{display:block;color:var(--color-text-tertiary)}
.wx-bignum{font-size:22px;font-weight:700;margin-bottom:10px;display:flex;gap:8px;align-items:center}
.wx-query{display:flex;align-items:center;gap:8px;padding:6px 0;font-size:13px}
.wx-query div{flex:1}
.wx-query small{display:block;color:var(--color-text-tertiary)}
.wx-meta-nums{display:flex;gap:18px;margin:6px 0}
.wx-meta-nums div{display:grid}
.wx-meta-nums b{font-size:18px}
.wx-meta-nums small{color:var(--color-text-tertiary)}
.wx-cols-blog{grid-template-columns:3fr 2fr}
.wx-blog-head,.wx-blog-row{display:grid;grid-template-columns:minmax(0,1fr) 90px 60px 100px;gap:10px;align-items:center}
.wx-blog-head{font-size:12.5px;color:var(--color-text-secondary);padding-bottom:8px}
.wx-blog-head h3{margin:0!important}
.wx-blog-head span,.wx-blog-row > span{text-align:right}
.wx-blog-row{padding:12px 0;border-top:1px solid var(--color-neutral-200);font-size:13px}
.wx-blog-title{display:flex;gap:10px;align-items:center;min-width:0}
.wx-blog-title img{width:34px;height:34px;border-radius:6px;object-fit:cover;flex:none}
.wx-blog-title > div{min-width:0}
.wx-blog-title a{color:var(--color-text-primary);text-decoration:none;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wx-blog-title a:hover{color:var(--color-accent-700)}
.wx-blog-title small{color:var(--color-text-tertiary)}
.wx-heat{display:grid;gap:2px}
.wx-heat-row{display:grid;grid-template-columns:repeat(7,1fr) 44px;gap:2px}
.wx-heat-row span{height:12px;border-radius:1px}
.wx-heat-row em{font-style:normal;font-size:9.5px;color:var(--color-text-secondary);line-height:12px;padding-left:4px}
.wx-heat-days b{font-size:11px;font-weight:500;text-align:center;color:var(--color-text-secondary);padding-top:4px}
.wx-heat-scale{display:grid;grid-template-columns:repeat(5,1fr);margin-top:8px;height:6px;max-width:calc(100% - 46px)}
.wx-heat-scale span:nth-child(1){background:var(--color-accent-100)}.wx-heat-scale span:nth-child(2){background:var(--color-accent-200)}.wx-heat-scale span:nth-child(3){background:var(--color-accent-400)}.wx-heat-scale span:nth-child(4){background:var(--color-accent-600)}.wx-heat-scale span:nth-child(5){background:var(--color-accent-700)}
.wx-heat-scale-l{display:flex;justify-content:space-between;color:var(--color-text-tertiary);max-width:calc(100% - 46px)}
.wx-traffic{display:grid;grid-template-columns:minmax(0,2.1fr) minmax(0,1fr);gap:16px;align-items:start}
.wx-traffic-main,.wx-traffic-side{display:grid;gap:16px}
.wx-card-t{font-size:14px!important;font-weight:600!important;margin-bottom:14px!important}
.wx-duo{display:grid;grid-template-columns:1fr 1fr}
.wx-duo div{display:grid;gap:4px;padding:4px 18px}
.wx-duo div+div{border-left:1px solid var(--color-neutral-200)}
.wx-duo span{font-size:13px}
.wx-duo b{font-size:20px;font-weight:600;display:flex;gap:8px;align-items:center}
.wx-duo-cards{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.wx-donut{display:flex;align-items:center;gap:18px;flex-wrap:wrap}
.wx-legend{list-style:none;margin:0;padding:0;display:grid;gap:10px;font-size:13px}
.wx-legend li{display:flex;gap:8px;align-items:flex-start}
.wx-legend small{display:block;color:var(--color-text-secondary)}
.wx-dot{width:9px;height:9px;border-radius:50%;margin-top:5px;flex:none}
.wx-country{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:18px}
.wx-country h4{font-size:13px!important;font-weight:600!important;margin-bottom:12px!important}
.wx-country .wx-bl-row{margin-bottom:14px}
.wx-scale{display:flex;align-items:center;gap:8px;margin-top:8px}
.wx-scale span{width:70px;height:8px;background:linear-gradient(90deg,#CDE1FF,#1B6930)}
.wx-scale small{color:var(--color-text-secondary)}
.wx-pager{display:flex;gap:8px;justify-content:center;margin-top:8px}
.wx-pager button{width:26px;height:26px;border-radius:50%;border:1px solid var(--color-neutral-300);background:var(--color-white);color:var(--color-accent-700);cursor:pointer}
.wx-pager button:disabled{color:var(--color-text-disabled);cursor:default}
.wx-insight{margin:0;font-size:13px}
.wx-live{position:fixed;right:18px;bottom:18px;z-index:80;display:flex;flex-direction:column;align-items:flex-end;gap:8px;max-width:calc(100vw - 36px)}
.wx-live-pill{display:inline-flex;align-items:center;gap:8px;background:var(--color-text-primary);color:var(--color-white)!important;border:0;border-radius:999px;padding:8px 14px;font-size:13px;font-weight:600;cursor:pointer;box-shadow:0 8px 22px rgba(0,0,0,.2)}
.wx-beacon{width:9px;height:9px;border-radius:50%;background:var(--color-neutral-400);position:relative;display:inline-block}
.wx-beacon.is-on{background:var(--color-green-600)}
.wx-beacon.is-on::after{content:"";position:absolute;inset:-4px;border-radius:50%;border:2px solid var(--color-green-600);opacity:.6;animation:wx-ping 1.8s ease-out infinite}
@keyframes wx-ping{from{transform:scale(.6);opacity:.7}to{transform:scale(1.6);opacity:0}}
.wx-toast{display:flex;gap:10px;align-items:flex-start;background:var(--color-white);border-radius:8px;padding:10px 14px;width:320px;max-width:100%;box-shadow:0 10px 26px rgba(22,45,61,.2);animation:wx-in .25s ease-out}
@keyframes wx-in{from{transform:translateY(8px);opacity:0}to{transform:none;opacity:1}}
.wx-toast b,.wx-live-panel li b{display:block;font-size:13px;font-weight:600}
.wx-toast small,.wx-live-panel li small{display:block;color:var(--color-text-tertiary);font-size:12px}
.wx-livedot{flex:none;width:8px;height:8px;border-radius:50%;margin-top:5px;background:var(--color-accent-700)}
.wx-toast.is-good .wx-livedot{background:var(--color-green-600)}.wx-toast.is-bad .wx-livedot{background:var(--color-text-error-primary)}
.wx-live-panel{width:360px;max-width:100%;max-height:min(460px,70vh);overflow:auto;background:var(--color-white);border-radius:10px;padding:12px 14px;box-shadow:0 14px 34px rgba(22,45,61,.24)}
.wx-live-head{display:flex;align-items:center;gap:10px;margin-bottom:6px}
.wx-live-head b{flex:1}
.wx-x{border:0;background:none;font-size:20px;line-height:1;cursor:pointer;color:var(--color-text-tertiary)}
.wx-live-panel ul{list-style:none;margin:0;padding:0}
.wx-live-panel li{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid var(--color-neutral-200)}
.wx-live-panel li:last-child{border-bottom:0}
.wx button:focus-visible,.wx select:focus-visible{outline:2px solid var(--color-accent-700);outline-offset:2px}
.wx-mobnav{display:none}
@media (prefers-reduced-motion:reduce){.wx-beacon.is-on::after,.wx-toast{animation:none}}
@media (max-width:1100px){.wx-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.wx-traffic{grid-template-columns:1fr}}
@media (max-width:860px){
  .wx{grid-template-columns:1fr}
  .wx-side{display:none}
  .wx-main{padding:16px 16px 80px}
  .wx-mobnav{display:flex;gap:6px;margin-bottom:12px}
  .wx-mobnav button{flex:1;border:1px solid var(--color-neutral-300);background:var(--color-white);border-radius:6px;padding:8px;cursor:pointer}
  .wx-mobnav button[aria-pressed="true"]{background:var(--color-accent-700);color:var(--color-white);border-color:var(--color-accent-700)}
  .wx-mobnav-links{overflow-x:auto}
  .wx-mobnav-links a{flex:1;white-space:nowrap;text-align:center;border:1px solid var(--color-neutral-300);background:var(--color-white);border-radius:6px;padding:8px;color:var(--color-text-primary);text-decoration:none;font-size:13px}
  .wx-toprow,.wx-cols,.wx-cols-blog,.wx-duo-cards,.wx-country{grid-template-columns:1fr}
  .wx-col{padding:14px 0!important;border-left:0!important;border-top:1px solid var(--color-neutral-200)}
  .wx-col:first-child{border-top:0}
  .wx-kpis{grid-template-columns:1fr}
  .wx-blog-head,.wx-blog-row{grid-template-columns:minmax(0,1fr) 70px 44px 70px}
}
/* Inside the admin shell (S7.1): the shell has the nav and the chrome, so the
   page is one column, and the section tabs scroll sideways on a phone. The
   .wx-side and .wx-mobnav rules above are for /dev/marketing-preview. */
.wx.wx-inshell{display:block;min-height:calc(100dvh - 4rem)}
.wx-inshell .wx-main{padding:20px 24px 40px}
.wx-tabs{display:flex;gap:6px;overflow-x:auto;margin:0 0 16px;padding-bottom:2px;scrollbar-width:thin}
.wx-tabs button{flex:none;white-space:nowrap;border:1px solid var(--color-neutral-300);background:var(--color-white);border-radius:18px;padding:6px 14px;font-size:13px;cursor:pointer}
.wx-tabs a{flex:none;white-space:nowrap;border:1px solid var(--color-neutral-300);background:var(--color-white);border-radius:18px;padding:6px 14px;font-size:13px;color:inherit;text-decoration:none}
.wx-tabs button:hover,.wx-tabs a:hover{background:var(--color-neutral-100)}
.wx-tabs button[aria-current="page"],.wx-tabs button[aria-pressed="true"]{background:var(--color-accent-700);border-color:var(--color-accent-700);color:var(--color-white)}
.wx-head h2{margin:0!important}
@media (max-width:1023.98px){.wx-inshell .wx-live{bottom:calc(4rem + env(safe-area-inset-bottom) + 12px)}}
@media (max-width:860px){
  .wx-inshell .wx-main{padding:16px 16px 32px}
  .wx-inshell .wx-toprow,.wx-inshell .wx-cols,.wx-inshell .wx-cols-blog,.wx-inshell .wx-duo-cards,.wx-inshell .wx-country{grid-template-columns:minmax(0,1fr)}
  .wx-inshell .wx-ask-chips{flex-wrap:wrap}
  .wx-inshell .wx-ask-chips span{white-space:normal}
}
`;
