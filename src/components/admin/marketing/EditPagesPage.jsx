'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { RiArrowLeftSLine, RiCheckLine, RiCloseLine, RiErrorWarningLine, RiSave3Line } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { AdminTable, clearCachedLoad, StatCard, staticList, useCachedLoad } from '@/components/admin/kit';
import { CARD, FIELD, KitPage, LABEL, Pill, Section, TEXTAREA } from '@/components/admin/kit/pageUi';
import SitePageEditor from '@/components/SitePageEditor';
import { getStoredToken } from '@/lib/authStorage';
import { cx } from '@/lib/board/cx';

/**
 * Edit pages (/marketing/pages): the site's editable pages and the SEO panel
 * for one of them, in the kit look (admin redesign S7.2; the old Content →
 * Edit Pages section). Everything comes from /api/pages: the scores are
 * koott-b utils/seoScore.js's, so the list, the editor and any publish check
 * agree. "Content" opens the page's form-and-preview editor
 * (SitePageEditor), unchanged. The Google preview keeps Google's own result
 * colours (#1A0DAB, #4D5156): an intentional exception to theme tokens.
 */

const API = process.env.NEXT_PUBLIC_BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';
const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.koott.in';

// Advice, matching utils/seoScore.js. Over the range warns; it never blocks.
const TITLE_MAX = 60;
const DESC_MAX = 160;
const GOOGLE_TITLE = '#1A0DAB';
const GOOGLE_TEXT = '#4D5156';

export async function pagesApi(path, { method = 'GET', body } = {}) {
  const token = getStoredToken?.();
  const res = await fetch(`${API}/pages${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.message || `Request failed (${res.status})`);
  return json?.data ?? json;
}

// page_meta keys are site_home / site_about / …; SitePageEditor's registry is
// keyed home / about / …
const editorIdFor = (key) => String(key || '').replace(/^site_/, '');

const PAGES_CACHE = 'marketing-pages';
const STATUS = { good: ['Good', 'green'], needs_attention: ['Needs attention', 'amber'], critical: ['Critical', 'red'] };

function SeoPill({ status, score }) {
  const [label, tone] = STATUS[status] || [status, 'gray'];
  return (
    <Pill tone={tone} className="gap-1.5">
      {label}
      {typeof score === 'number' ? <b className="font-semibold tabular-nums opacity-80">{score}</b> : null}
    </Pill>
  );
}

function Counter({ value, max }) {
  const n = (value || '').length;
  return (
    <span className={cx('ml-auto text-caption-1-medium tabular-nums', n === 0 ? 'text-text-tertiary' : n > max ? 'text-status-needs-marking-text' : 'text-accent-700')}>
      {n} / {max}
    </span>
  );
}

const FILTERS = [
  ['all', 'All'],
  ['needs', 'Needs work'],
  ['missing', 'Missing metadata'],
  ['noindex', 'Hidden from Google'],
];

const updated = (p) => (p.updatedAt ? new Date(p.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

/* --------------------------------------------------------------- list */

function PagesList({ onSeo, onContent }) {
  const load = useCachedLoad(PAGES_CACHE, 'all', () => pagesApi(''));
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const pages = useMemo(() => load.data?.pages || [], [load.data]);
  const s = load.data?.summary;

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return pages
      .filter((p) => {
        if (filter === 'needs' && p.seoStatus === 'good') return false;
        if (filter === 'noindex' && p.indexable) return false;
        if (filter === 'missing' && p.seo?.title && p.seo?.description) return false;
        if (!needle) return true;
        return `${p.name} ${p.path} ${p.seo?.focus_keyword || ''}`.toLowerCase().includes(needle);
      })
      .map((p) => ({ ...p, id: p.key }));
  }, [pages, q, filter]);

  const columns = useMemo(
    () => [
      { id: 'name', header: 'Page', cell: ({ row }) => <span className="text-body-medium text-text-primary">{row.original.name}</span> },
      {
        id: 'path',
        header: 'URL',
        cell: ({ row }) => <code className="rounded bg-background-tertiary-default px-1.5 py-0.5 text-caption-1-regular text-text-secondary">{row.original.path}</code>,
      },
      { id: 'type', header: 'Type', cell: ({ row }) => <span className="text-text-tertiary">{row.original.pageType}</span>, meta: { className: 'max-lg:hidden' } },
      {
        id: 'seo',
        header: 'SEO',
        cell: ({ row }) => (row.original.pageType === 'system' ? <span className="text-text-tertiary">—</span> : <SeoPill status={row.original.seoStatus} score={row.original.seoScore} />),
      },
      {
        id: 'google',
        header: 'Google',
        cell: ({ row }) => {
          const p = row.original;
          if (p.pageType === 'system') return <span className="text-text-tertiary">—</span>;
          return p.indexable ? <span className="text-text-tertiary">Visible</span> : <span className="font-medium text-status-needs-marking-text">Hidden</span>;
        },
      },
      {
        id: 'updated',
        header: 'Updated',
        cell: ({ row }) => (
          <span className="flex flex-col text-text-tertiary">
            {updated(row.original)}
            {row.original.updatedBy ? <small className="text-caption-1-regular">{row.original.updatedBy}</small> : null}
          </span>
        ),
        meta: { className: 'max-md:hidden' },
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <span className="flex justify-end gap-2">
            <Button variant="secondary" size="small" onClick={() => onContent(row.original.key)} aria-label={`Edit content: ${row.original.name}`}>
              Content
            </Button>
            {row.original.pageType !== 'system' ? (
              <Button variant="primary" size="small" onClick={() => onSeo(row.original.key)} aria-label={`Edit SEO: ${row.original.name}`}>
                SEO
              </Button>
            ) : null}
          </span>
        ),
        meta: { align: 'end' },
      },
    ],
    [onSeo, onContent],
  );

  return (
    <>
      {s ? (
        <div className="grid min-w-0 grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Pages" value={s.total} />
          <StatCard label="Good SEO" value={s.good} />
          <StatCard label="Needs attention" value={s.needsAttention} />
          <StatCard label="Critical" value={s.critical} />
          <StatCard label="No SEO title" value={s.missingTitle} />
          <StatCard label="Hidden from Google" value={s.noindex} />
        </div>
      ) : null}
      <AdminTable
        aria-label="Site pages"
        list={staticList({ rows, isLoading: load.isLoading, hasLoaded: load.hasLoaded, error: load.error, reload: load.reload })}
        columns={columns}
        rowLabel={(p) => p.name}
        onRowClick={(p) => (p.pageType === 'system' ? onContent(p.key) : onSeo(p.key))}
        search={
          <input
            type="search"
            aria-label="Search pages"
            placeholder="Search by name, URL or keyword"
            className={cx(FIELD, 'w-full')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        }
        toolbar={
          <div role="group" aria-label="Show" className="flex min-w-0 flex-wrap gap-1.5">
            {FILTERS.map(([k, label]) => (
              <button
                key={k}
                type="button"
                aria-pressed={filter === k}
                onClick={() => setFilter(k)}
                className={cx(
                  'rounded-full border px-2.5 py-1 text-caption-1-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus-ring',
                  filter === k ? 'border-accent-700 bg-accent-700 text-text-white' : 'border-separator-border bg-background-full text-text-secondary hover:bg-background-primary-hover',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        }
        emptyMessage={pages.length === 0 ? 'No pages have been added to the CMS yet.' : 'No pages match this search.'}
        noun="pages"
      />
    </>
  );
}

/* --------------------------------------------------------------- SEO editor */

function Field({ label, hint, counter, children }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="flex flex-wrap items-baseline gap-2">
        <span className={LABEL}>{label}</span>
        {hint ? <span className="text-caption-1-regular text-text-tertiary">{hint}</span> : null}
        {counter}
      </span>
      {children}
    </label>
  );
}

const MARK = {
  pass: [RiCheckLine, 'bg-status-completed-bg text-status-completed-text', 'text-text-secondary'],
  warn: [RiErrorWarningLine, 'bg-status-needs-marking-bg text-status-needs-marking-text', 'text-text-secondary'],
  fail: [RiCloseLine, 'bg-status-no-show-bg text-status-no-show-text', 'font-medium text-text-error-primary'],
};

function SeoEditor({ pageKey, onBack }) {
  const [state, setState] = useState({ loading: true, error: null, page: null });
  const [seo, setSeo] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(null);
  const dirty = useRef(false);

  useEffect(() => {
    let off = false;
    pagesApi(`/${encodeURIComponent(pageKey)}`)
      .then((d) => {
        if (off) return;
        setState({ loading: false, error: null, page: d });
        setSeo({
          focus_keyword: d.seo?.focus_keyword || '',
          title: d.seo?.title || '',
          description: d.seo?.description || '',
          canonical: d.seo?.canonical || '',
          robots_index: d.seo?.robots_index !== false,
          robots_follow: d.seo?.robots_follow !== false,
        });
        setAnalysis(d.analysis || null);
      })
      .catch((e) => !off && setState({ loading: false, error: e.message, page: null }));
    return () => {
      off = true;
    };
  }, [pageKey]);

  // Live score, debounced: the backend scores the draft with the same code
  // that scored the row in the list. Only after an edit.
  useEffect(() => {
    if (!seo || !state.page || !dirty.current) return undefined;
    const t = setTimeout(async () => {
      try {
        setAnalysis(await pagesApi('/score', { method: 'POST', body: { page: { ...state.page, seo, social: state.page.social } } }));
      } catch (_) {
        /* keep the previous analysis rather than blanking it */
      }
    }, 400);
    return () => clearTimeout(t);
  }, [seo, state.page]);

  // Guard against losing edits to an accidental refresh.
  useEffect(() => {
    const warn = (e) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const set = (k, v) => {
    dirty.current = true;
    setSaved(null);
    setSeo((s) => ({ ...s, [k]: v }));
  };

  const save = async () => {
    setSaving(true);
    try {
      await pagesApi(`/${encodeURIComponent(pageKey)}/seo`, { method: 'PATCH', body: { seo } });
      dirty.current = false;
      // The list's scores and counts changed: ask again on the way back.
      clearCachedLoad(PAGES_CACHE);
      setSaved({ ok: true, text: 'Saved' });
    } catch (e) {
      setSaved({ ok: false, text: `Couldn’t save: ${e.message}` });
    } finally {
      setSaving(false);
    }
  };

  const back = (
    <Button variant="ghost" size="small" leadingIcon={RiArrowLeftSLine} onClick={onBack}>
      All pages
    </Button>
  );

  if (state.loading) return <div className={cx(CARD, 'h-48 animate-pulse motion-reduce:animate-none')} aria-label="Loading the page" role="status" />;
  if (state.error) {
    return (
      <div role="alert" className={cx(CARD, 'flex flex-col items-start gap-2 p-4')}>
        <h2 className="text-body-semibold text-text-primary">Couldn’t load this page.</h2>
        <p className="text-body-regular text-text-secondary">{state.error}</p>
        {back}
      </div>
    );
  }

  const p = state.page;
  const url = `${SITE}${p.path === '/' ? '' : p.path}`;

  return (
    <>
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        {back}
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="text-title-3-semibold text-text-primary">{p.name}</h2>
          <code className="truncate text-caption-1-regular text-text-secondary">{p.path}</code>
        </div>
        {analysis ? <SeoPill status={analysis.status} score={analysis.score} /> : null}
      </div>

      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
        <Section title="Search engine listing" id="seo-listing">
          <div className="flex min-w-0 flex-col gap-4">
            <Field label="Focus keyword" hint="the phrase you want this page to rank for">
              <input className={FIELD} value={seo.focus_keyword} onChange={(e) => set('focus_keyword', e.target.value)} placeholder="online counselling in Malayalam" />
            </Field>
            <Field label="SEO title" hint="the headline Google shows" counter={<Counter value={seo.title} max={TITLE_MAX} />}>
              <input className={FIELD} value={seo.title} onChange={(e) => set('title', e.target.value)} placeholder={p.name} />
            </Field>
            <Field label="Meta description" hint="the summary under the headline" counter={<Counter value={seo.description} max={DESC_MAX} />}>
              <textarea rows={3} className={cx(TEXTAREA, 'resize-y')} value={seo.description} onChange={(e) => set('description', e.target.value)} />
            </Field>
            <Field label="Canonical URL" hint="leave blank to use this page’s own address">
              <input className={FIELD} value={seo.canonical} onChange={(e) => set('canonical', e.target.value)} placeholder={url} />
            </Field>
            <div className="flex flex-col gap-2 text-body-regular text-text-secondary">
              <label className="flex items-center gap-2">
                <input type="checkbox" className="size-4 accent-accent-700" checked={seo.robots_index} onChange={(e) => set('robots_index', e.target.checked)} />
                Show this page on Google
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" className="size-4 accent-accent-700" checked={seo.robots_follow} onChange={(e) => set('robots_follow', e.target.checked)} />
                Let Google follow links on this page
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" size="small" leadingIcon={RiSave3Line} onClick={save} disabled={saving}>
                {saving ? 'Saving…' : 'Save SEO settings'}
              </Button>
              <span role="status" className={cx('text-caption-1-medium', saved?.ok === false ? 'text-text-error-primary' : 'text-accent-700')}>
                {saved?.text || ''}
              </span>
            </div>
          </div>
        </Section>

        <div className="flex min-w-0 flex-col gap-4">
          <Section title="Preview on Google" id="seo-preview">
            <div className="flex min-w-0 flex-col gap-1 rounded-lg border border-separator-border bg-background-full p-3">
              <span className="break-all text-caption-1-regular text-accent-700">{url}</span>
              {/* Google's own result colours: an intentional exception to theme tokens. */}
              <span className="text-[18px] leading-snug" style={{ color: GOOGLE_TITLE }}>
                {seo.title || p.name}
              </span>
              <span className="text-body-regular leading-normal" style={{ color: GOOGLE_TEXT }}>
                {seo.description || 'No description yet. Google will pick its own text from the page.'}
              </span>
            </div>
            {!seo.robots_index ? (
              <p className="mt-3 rounded-lg bg-status-needs-marking-bg px-3 py-2 text-caption-1-regular text-status-needs-marking-text">
                This page is hidden from Google, so it will not appear in search results at all.
              </p>
            ) : null}
          </Section>
          <Section title="SEO checklist" id="seo-checks">
            {!analysis ? (
              <p className="text-body-regular text-text-tertiary">Working it out…</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {analysis.checks.map((c) => {
                  const [Icon, markCls, textCls] = MARK[c.status] || MARK.warn;
                  return (
                    <li key={c.key} className={cx('flex gap-2 text-caption-1-regular', textCls)}>
                      <span className={cx('mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full', markCls)}>
                        <Icon className="size-3" aria-hidden />
                        <span className="sr-only">{c.status === 'pass' ? 'Pass:' : c.status === 'fail' ? 'Fail:' : 'Warning:'}</span>
                      </span>
                      {c.message}
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>
        </div>
      </div>
    </>
  );
}

/* --------------------------------------------------------------- page */

export default function EditPagesPage() {
  const [seoKey, setSeoKey] = useState(null);
  const [editKey, setEditKey] = useState(null);

  if (editKey) {
    // The same form-and-live-preview editor the admin panel uses.
    return <SitePageEditor pageId={editorIdFor(editKey)} onBack={() => setEditKey(null)} />;
  }
  return (
    <KitPage title="Edit pages" description="The site’s pages: their content, and how each one shows on Google.">
      {seoKey ? <SeoEditor pageKey={seoKey} onBack={() => setSeoKey(null)} /> : <PagesList onSeo={setSeoKey} onContent={setEditKey} />}
    </KitPage>
  );
}
