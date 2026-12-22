// Builds the SEO check's recorded content (story 15.2, criterion 8): the blog
// posts, categories, authors, events, jobs and therapists koott.in publishes, as
// koott-b's public API answers them after migration 0042 and the backup loaders, so
// the mock backend (SEO mode only) serves them and CI needs no koott-b.
//
//   node e2e/seo/fixtures/build-content-fixtures.mjs <koott-b bundle dir> [<therapists file>]
//   e.g. node e2e/seo/fixtures/build-content-fixtures.mjs ../koott-b/data/wix-backup-2026-12-10
//
// The therapists file is live-therapists-2026-12-09.json beside the bundle unless
// named. Only a therapist's address, name, title and description are taken: the
// rest of the mock's record is a placeholder (../../support/mock/fixtures/seoTherapists.mjs).
//
// Reads the bundle's posts.json, categories.json, members.json, events.json and
// jobs.json (the published koott.in pages, captured by koott-b's
// scripts/wix-backup/capture.js) and writes e2e/seo/fixtures/content.json. Rows
// follow koott-b's loader (scripts/wix-backup/load.js plan()) and controllers:
// the same titles, SEO text, authors, category links and dates.
//
// Text only: no image files. Image URLs are the koott.in (Wix) source URLs.
// Post and event bodies are cut to their first few text blocks to keep the file
// small; everything the check reads (title, SEO title and description, author,
// categories, dates, the h1's text) is kept whole.
//
// Then checks every baseline post, category, member, event, job and therapist URL
// against e2e/seo/baseline.json (title, description, h1 text) and exits 1 on a mismatch.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, 'content.json');
const BASELINE = path.join(here, '..', 'baseline.json');
const SITE = 'https://www.koott.in';
const BODY_BLOCKS = 2;
const BLOCK_MAX = 400;
const EXCERPT_MAX = 300;

const squash = (s) => (s == null ? null : String(s).replace(/\s+/g, ' ').trim() || null);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const idFor = (kind, slug) => {
  const h = crypto.createHash('sha1').update(`${kind}:${slug}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
const cut = (s, n) => {
  const t = squash(s);
  if (!t || t.length <= n) return t;
  return `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…`;
};

/** The first few text blocks as clean HTML (the post page's HTML path, lib/blog/blocks). */
function bodyHtml(blocks, n = BODY_BLOCKS) {
  const out = [];
  for (const b of blocks || []) {
    if (out.length >= n) break;
    const text = cut(b.text, BLOCK_MAX);
    if (b.type === 'heading' && text) out.push(`<h${Math.min(4, Math.max(2, Number(b.level) || 2))}>${esc(text)}</h${Math.min(4, Math.max(2, Number(b.level) || 2))}>`);
    else if ((b.type === 'paragraph' || b.type === 'quote') && text) out.push(`<p>${esc(text)}</p>`);
    else if (b.type === 'list' && Array.isArray(b.items)) {
      const tag = b.ordered ? 'ol' : 'ul';
      out.push(`<${tag}>${b.items.slice(0, 6).map((it) => `<li>${esc(cut(it.text, BLOCK_MAX) || '')}</li>`).join('')}</${tag}>`);
    }
  }
  return out.join('\n');
}

/** Job sections as the markdown-ish `description` the job page renders (lib/careers/description) ("## ", "1. ", "- "). */
function jobMarkdown(sections) {
  return sections.map((s) => {
    const parts = (s.blocks || []).map((b) => {
      if (b.type === 'list') return b.items.map((it, i) => `${b.ordered ? `${i + 1}.` : '-'} ${squash(it.text) || ''}`).join('\n');
      return squash(b.text) || '';
    }).filter(Boolean);
    return `## ${s.heading}\n\n${parts.join('\n\n')}`;
  }).join('\n\n');
}

const read = (dir, name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')).items;

function build(dir, therapistsFile) {
  const posts = read(dir, 'posts.json');
  const categories = read(dir, 'categories.json');
  const members = read(dir, 'members.json');
  const events = read(dir, 'events.json');
  const jobs = read(dir, 'jobs.json');
  const authorSlugs = new Set(members.map((m) => m.slug));

  const authorsOut = members.map((m) => ({
    slug: m.slug,
    name: m.name,
    title: m.title || null,
    bio: m.about || null,
    avatar_url: m.avatar?.src || null,
    profile_path: `/members-area/${encodeURIComponent(m.slug)}/profile`,
    date_created: m.joined_at || null,
  }));

  const categoriesOut = categories.map((c) => ({
    slug: c.slug,
    label: c.label,
    description: c.description || null,
    display_position: Number.isInteger(c.display_position) ? c.display_position : null,
    cover_image_url: c.cover?.src || null,
    seo_title: squash(c.seo?.title),
    seo_description: squash(c.seo?.description),
    path: `/blog/categories/${encodeURIComponent(c.slug)}`,
  })).sort((a, b) => (a.display_position ?? 1e9) - (b.display_position ?? 1e9) || a.label.localeCompare(b.label));

  const postsOut = posts.map((p) => ({
    id: idFor('post', p.slug),
    slug: p.slug,
    title: p.title,
    excerpt: cut(p.excerpt, EXCERPT_MAX),
    content: bodyHtml(p.blocks),
    featured_image_url: p.cover?.src || null,
    author_id: null,
    author_name: p.author?.name || null,
    status: 'published',
    tags: (p.tags || []).map((t) => t.label),
    categories: (p.categories || []).map((c) => c.label),
    read_time_minutes: p.read_time_minutes || 5,
    seo_title: squash(p.seo_title),
    seo_description: squash(p.seo_description),
    focus_keyword: null,
    meta_keywords: [],
    canonical_url: null,
    view_count: 0,
    created_at: p.published_at,
    updated_at: p.modified_at || p.published_at,
    published_at: p.published_at,
    author_slug: p.author?.slug && authorSlugs.has(p.author.slug) ? p.author.slug : null,
    source_url: `${SITE}${p.url}`,
    modified_at: p.modified_at || null,
    // Category slugs in the live order (blog_post_categories); the mock turns
    // them into `category_refs` and the category pages' post lists.
    category_slugs: (p.categories || []).map((c) => c.slug),
  }));

  const eventsOut = events.map((e) => ({
    id: idFor('event', e.slug),
    slug: e.slug,
    status: 'published',
    seo_title: squash(e.seo?.title),
    seo_description: squash(e.seo?.description),
    canonical_url: null,
    cms_data: {},
    created_at: e.created_at || null,
    updated_at: e.modified_at || null,
    title: e.title,
    starts_at: e.start || null,
    ends_at: e.end || null,
    event: {
      title: e.title,
      description: e.description,
      about: e.about,
      start: e.start,
      end: e.end,
      time_zone: e.time_zone,
      schedule_tbd: e.schedule_tbd,
      when_text: e.when_text,
      location: e.location,
      attendance_mode: e.attendance_mode,
      event_status: e.event_status,
      registration: e.registration,
      image_url: e.image?.src || null,
      image: e.image ? { width: e.image.width, height: e.image.height, alt: e.image.alt || '' } : null,
      blocks: (e.blocks || []).filter((b) => b.type !== 'image').slice(0, 12)
        .map((b) => (b.type === 'list' ? { type: 'list', ordered: Boolean(b.ordered), items: b.items.map((it) => ({ text: squash(it.text) })) } : { type: b.type, ...(b.level ? { level: b.level } : {}), text: squash(b.text) })),
      html: bodyHtml(e.blocks, 12),
      source_url: `${SITE}${e.url}`,
    },
  }));

  const jobsOut = jobs.map((j) => ({
    id: idFor('job', j.slug),
    slug: j.slug,
    title: j.title,
    description: jobMarkdown(j.sections),
    location: j.location || null,
    employment_type: j.job_type || null,
    min_experience_years: null,
    max_experience_years: null,
    status: 'open',
    content: { wix_job: { labels: j.labels, source_url: `${SITE}${j.url}` } },
    seo_title: squash(j.seo?.title),
    seo_description: squash(j.seo?.description),
    published_at: null,
    source_url: `${SITE}${j.url}`,
  }));

  const therapistsOut = JSON.parse(fs.readFileSync(therapistsFile, 'utf8')).therapists
    .map((t) => ({ slug: t.slug, name: squash(t.name), seo_title: squash(t.title), seo_description: squash(t.description) }))
    .sort((a, b) => (a.slug < b.slug ? -1 : 1));

  return {
    note: 'Generated by e2e/seo/fixtures/build-content-fixtures.mjs from the koott-b koott.in backup bundle (story 15.2). Do not edit by hand.',
    bundle: path.basename(path.resolve(dir)),
    counts: { posts: postsOut.length, categories: categoriesOut.length, authors: authorsOut.length, events: eventsOut.length, jobs: jobsOut.length, therapists: therapistsOut.length },
    posts: postsOut,
    categories: categoriesOut,
    authors: authorsOut,
    events: eventsOut,
    jobs: jobsOut,
    therapists: therapistsOut,
  };
}

/** Each baseline content URL's live title / description / h1 against what the data gives. */
function verify(content) {
  const baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8')).urls;
  const decode = (u) => { try { return decodeURIComponent(u); } catch { return u; } };
  const last = (u, i) => decode(u.split('/').filter(Boolean)[i]);
  const want = {
    post: (e) => content.posts.find((p) => p.slug === last(e.url, 1)),
    category: (e) => content.categories.find((c) => c.slug === last(e.url, 2)),
    member: (e) => content.authors.find((a) => a.slug === last(e.url, 1)),
    event: (e) => content.events.find((v) => v.slug === last(e.url, 1)),
    job: (e) => content.jobs.find((j) => j.slug === last(e.url, 1)),
    therapist: (e) => content.therapists.find((t) => t.slug === last(e.url, 1)),
  };
  const fields = {
    post: (r) => ({ title: r.seo_title, description: r.seo_description, h1: r.title }),
    category: (r) => ({ title: r.seo_title, description: r.seo_description, h1: null }),
    member: (r) => ({ title: 'Member Page | Koott', description: null, h1: r.name }),
    event: (r) => ({ title: r.seo_title, description: r.seo_description, h1: r.title }),
    job: (r) => ({ title: r.seo_title, description: r.seo_description, h1: r.title }),
    therapist: (r) => ({ title: r.seo_title, description: r.seo_description, h1: null }),
  };
  const problems = [];
  let checked = 0;
  for (const e of baseline) {
    // The two Koottukaari URLs are peer-listener plans, not people.
    if (!want[e.kind] || /^\/service-page\/koottukaari(-1)?$/.test(e.url)) continue;
    checked += 1;
    const row = want[e.kind](e);
    if (!row) { problems.push(`${e.url}: no row`); continue; }
    const got = fields[e.kind](row);
    if (squash(got.title) !== squash(e.title)) problems.push(`${e.url}: title "${got.title}" vs live "${e.title}"`);
    if (squash(got.description) !== squash(e.description)) problems.push(`${e.url}: description differs`);
    if (got.h1 != null && squash(got.h1) !== squash(e.h1?.[0])) problems.push(`${e.url}: h1 "${got.h1}" vs live "${e.h1?.[0]}"`);
  }
  return { checked, problems };
}

function main() {
  const dir = process.argv[2];
  const therapists = process.argv[3] || path.join(dir || '', '..', 'live-therapists-2026-12-09.json');
  if (!dir || !fs.existsSync(path.join(dir, 'posts.json')) || !fs.existsSync(therapists)) {
    process.stderr.write('usage: node e2e/seo/fixtures/build-content-fixtures.mjs <koott-b data/wix-backup-<date> dir> [<koott-b live-therapists file>]\n');
    process.exit(2);
  }
  const content = build(dir, therapists);
  const { checked, problems } = verify(content);
  // One record per line: small, and a re-capture diffs by record.
  const lines = Object.entries(content).map(([k, v]) => (Array.isArray(v)
    ? `${JSON.stringify(k)}: [\n${v.map((r) => JSON.stringify(r)).join(',\n')}\n]`
    : `${JSON.stringify(k)}: ${JSON.stringify(v)}`));
  fs.writeFileSync(OUT, `{\n${lines.join(',\n')}\n}\n`);
  const kb = Math.round(fs.statSync(OUT).size / 1024);
  process.stdout.write(`wrote ${path.relative(process.cwd(), OUT)} (${kb} KB): ${Object.entries(content.counts).map(([k, v]) => `${v} ${k}`).join(', ')}\n`);
  process.stdout.write(`baseline: ${checked} content URLs checked, ${problems.length} mismatch(es)\n`);
  problems.forEach((p) => process.stdout.write(`  ${p}\n`));
  if (problems.length) process.exitCode = 1;
}

main();
