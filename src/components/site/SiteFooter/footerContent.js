/**
 * What SiteFooter shows (story 2.2, requirements 2–4): the admin "Pages →
 * Footer" editor's content (`cms.key = 'site_footer'`, shaped as
 * data/footerConfig.js DEFAULT_FOOTER) mapped onto the new footer's places.
 * Pure, with no server or browser code, so the server footer, the editor's
 * preview and /kit share it.
 *
 *   footerContent(null)            today's footer (2.1), exactly
 *   footerContent(stored)          stored sections over today's, each in its place
 *
 * Where each editor section goes:
 *   brand.company, brand.address   the base row's "company, address" line
 *   columns (top row)              one "Find help" group each (heading = group title)
 *   lowerColumns[0]                /get-in-touch and /faq under "Support" (before
 *                                  Sitemap), every other link under "Koott"
 *   lowerColumns[1]                "Legal"
 *   join                           the last link under "Koott"
 *   socials                        the social icons (instagram, facebook, youtube, linkedin)
 *   copyright                      the base row's first item
 *   sitemap                        the last link under "Support" (a plain link)
 *   crisis, helpline               the two notice lines
 * Not shown (held, story 2.2 Notes): brand.email / phone / whatsapp (the pills
 * come from lib/contact), the second-row headings, a third or later second-row
 * column. The four headings, the promise, the pills, CANCELLATION_RULE and the
 * marks are the view's own and never stored.
 *
 * The merge is today's (`mergeFooterConfig`: a section that is missing, null or
 * an empty list keeps the default). Then each link must be a Koott page (by
 * lib/returnUrl's check) or an https: address, with a label; other links are
 * left out, and a section left with no link keeps today's. A stored label equal
 * (ignoring case) to a DEFAULT_FOOTER label shows 2.1's sentence-case words, so a
 * seeded CMS renders today's footer exactly; other labels show as typed.
 */

import { DEFAULT_FOOTER, mergeFooterConfig } from '@/data/footerConfig';
import { safeReturnPath } from '@/lib/returnUrl';
import {
  ADDRESS, COMPANY, COPYRIGHT, CRISIS, FIND_HELP, HELPLINE, KOOTT_LINKS, LEGAL_LINKS, SOCIALS, SUPPORT_LINKS,
} from './footerLinks';

/** The social icons the view can draw. */
export const SOCIAL_ICONS = ['instagram', 'facebook', 'youtube', 'linkedin'];

/** Second-row links that belong under "Support" (by path). */
export const SUPPORT_PATHS = ['/get-in-touch', '/faq'];

/** The sitemap is a file, not a page: a plain link. */
const PLAIN_PATHS = new Set(['/sitemap.xml']);

/** A made-up origin to resolve stored paths against (the check is "stays on this origin"). */
const SITE = 'https://koott.invalid';

/** Tabs, newlines, other control characters and backslashes: never in a stored address. */
const UNSAFE = /[\\\u0000-\u001F\u007F-\u009F]/;

/**
 * A stored href as the footer may link it, or null.
 *   { href: '/faq', kind: 'page' }            a Koott page (next/link)
 *   { href: '/sitemap.xml', kind: 'plain' }   a Koott file (plain <a>)
 *   { href: 'https://…', kind: 'external' }   another site, https only (plain <a>)
 */
export function footerHref(raw) {
  if (typeof raw !== 'string' || UNSAFE.test(raw)) return null;
  const value = raw.trim();
  if (!value) return null;
  if (/^https:/i.test(value)) {
    let url;
    try {
      url = new URL(value);
    } catch {
      return null;
    }
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return null;
    return { href: value, kind: 'external' };
  }
  const path = safeReturnPath(value, SITE);
  if (!path) return null;
  return { href: path, kind: PLAIN_PATHS.has(path.split(/[?#]/)[0]) ? 'plain' : 'page' };
}

const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** 2.1's words for each DEFAULT_FOOTER label and heading, keyed in lower case. */
const DEFAULT_WORDS = (() => {
  const live = [
    ...DEFAULT_FOOTER.columns.flatMap((c) => [c.heading, ...c.links.map((l) => l.label)]),
    ...DEFAULT_FOOTER.lowerColumns.flatMap((c) => c.links.map((l) => l.label)),
    DEFAULT_FOOTER.join.label,
    DEFAULT_FOOTER.sitemap.label,
  ].map((l) => l.toLowerCase());
  const ours = [
    ...FIND_HELP.flatMap((g) => [g.title, ...g.links.map((l) => l.label)]),
    ...KOOTT_LINKS, ...SUPPORT_LINKS, ...LEGAL_LINKS,
  ].map((l) => (typeof l === 'string' ? l : l.label));
  const words = new Map();
  for (const w of ours) if (live.includes(w.toLowerCase())) words.set(w.toLowerCase(), w);
  return words;
})();

/** A stored label in the footer's words: 2.1's when it is today's (any case), else as typed. */
export function footerLabel(raw) {
  const t = text(raw);
  if (!t) return null;
  return DEFAULT_WORDS.get(t.toLowerCase()) ?? t;
}

/** One stored { label, href } as a view link, or null when either is unusable. */
function link(stored) {
  if (!stored || typeof stored !== 'object') return null;
  const label = footerLabel(stored.label);
  const target = footerHref(stored.href);
  return label && target ? { label, ...target } : null;
}

const links = (list) => (Array.isArray(list) ? list.map(link).filter(Boolean) : []);

/** 2.1's links as view links (its `plain` flag → kind). */
const asView = (list) => list.map((l) => ({ label: l.label, href: l.href, kind: l.plain ? 'plain' : 'page' }));

const DEFAULT_SUPPORT_PAGES = asView(SUPPORT_LINKS.filter((l) => !l.plain));

/** Today's footer (2.1), as the view draws it. */
export const DEFAULT_CONTENT = Object.freeze({
  findHelp: FIND_HELP.map((g) => ({ title: g.title, links: asView(g.links) })),
  koott: asView(KOOTT_LINKS),
  support: asView(SUPPORT_LINKS),
  legal: asView(LEGAL_LINKS),
  socials: SOCIALS.map((s) => ({ icon: s.icon, label: s.label, href: s.href })),
  copyright: COPYRIGHT,
  crisis: CRISIS,
  helpline: HELPLINE,
  company: COMPANY,
  address: ADDRESS,
});

const pathOf = (href) => (href.split(/[?#]/)[0].replace(/(.)\/+$/, '$1'));

function findHelp(columns) {
  if (!Array.isArray(columns)) return DEFAULT_CONTENT.findHelp;
  const groups = columns
    .map((c) => (c && typeof c === 'object' ? { title: footerLabel(c.heading), links: links(c.links) } : null))
    .filter((g) => g && g.title && g.links.length);
  return groups.length ? groups : DEFAULT_CONTENT.findHelp;
}

function socials(list) {
  if (!Array.isArray(list)) return DEFAULT_CONTENT.socials;
  const out = list
    .map((s) => {
      if (!s || typeof s !== 'object' || !SOCIAL_ICONS.includes(s.icon)) return null;
      const target = footerHref(s.href);
      if (!target || target.kind !== 'external') return null;
      const fallback = SOCIALS.find((d) => d.icon === s.icon)?.label;
      return { icon: s.icon, label: text(s.label) ?? fallback, href: target.href };
    })
    .filter(Boolean);
  return out.length ? out : DEFAULT_CONTENT.socials;
}

/**
 * The footer's content from a stored `site_footer` (or null / anything else:
 * today's footer). Never throws.
 */
export function footerContent(stored) {
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return DEFAULT_CONTENT;
  const cfg = mergeFooterConfig(stored);
  const lower = Array.isArray(cfg.lowerColumns) ? cfg.lowerColumns : [];

  // The second row's first column: its Contact and FAQ links under Support, the rest under Koott.
  const about = lower.length ? links(lower[0]?.links) : null;
  const aboutLinks = about && about.length ? about : null;
  const koottPages = aboutLinks
    ? aboutLinks.filter((l) => !(l.kind === 'page' && SUPPORT_PATHS.includes(pathOf(l.href))))
    : DEFAULT_CONTENT.koott.slice(0, -1);
  const supportPages = aboutLinks
    ? aboutLinks.filter((l) => l.kind === 'page' && SUPPORT_PATHS.includes(pathOf(l.href)))
    : DEFAULT_SUPPORT_PAGES;

  const legal = lower.length > 1 ? links(lower[1]?.links) : [];
  const join = link(cfg.join) ?? DEFAULT_CONTENT.koott[DEFAULT_CONTENT.koott.length - 1];
  const storedSitemap = link(cfg.sitemap);
  const sitemap = storedSitemap
    ? { ...storedSitemap, kind: storedSitemap.kind === 'external' ? 'external' : 'plain' }
    : DEFAULT_CONTENT.support[DEFAULT_CONTENT.support.length - 1];

  const brand = cfg.brand && typeof cfg.brand === 'object' ? cfg.brand : {};
  const address = Array.isArray(brand.address) ? brand.address.map(text).filter(Boolean) : [];

  return {
    findHelp: findHelp(cfg.columns),
    koott: [...koottPages, join],
    support: [...supportPages, sitemap],
    legal: legal.length ? legal : DEFAULT_CONTENT.legal,
    socials: socials(cfg.socials),
    copyright: text(cfg.copyright) ?? DEFAULT_CONTENT.copyright,
    crisis: text(cfg.crisis) ?? DEFAULT_CONTENT.crisis,
    helpline: text(cfg.helpline) ?? DEFAULT_CONTENT.helpline,
    company: text(brand.company) ?? DEFAULT_CONTENT.company,
    address: address.length ? address : DEFAULT_CONTENT.address,
  };
}
