/**
 * What SiteFooter shows (D1.3; story 2.2, requirements 2–4): the admin "Pages →
 * Footer" editor's content (`cms.key = 'site_footer'`, shaped as
 * data/footerConfig.js DEFAULT_FOOTER) mapped onto the footer's places.
 * Pure, with no server or browser code, so the server footer, the editor's
 * preview and /kit share it.
 *
 *   footerContent(null)            today's footer, exactly
 *   footerContent(stored)          stored sections over today's, each in its place
 *
 * Where each editor section goes:
 *   brand.company, brand.address   the bottom row's "company, address" line
 *   columns (top row)              one link section each (heading = title)
 *   lowerColumns[0]                "About Koott": its links, Join us (unless it is
 *                                  the address of one of them), then /get-in-touch and /faq
 *   lowerColumns[1]                "Links", then the sitemap; the three bottom-row
 *                                  policies (BOTTOM_POLICY_LABELS, any case) go to the bottom row
 *   join                           under "About Koott" (see above)
 *   socials                        the social icons (instagram, facebook, youtube, linkedin)
 *   copyright                      the bottom row's first item
 *   sitemap                        the last of "Links" (the /site-map page since D6.4b;
 *                                  a stored /sitemap.xml stays a plain link to the file)
 *   crisis, helpline               the two notice lines
 * Not shown (held, story 2.2 Notes): brand.email / phone / whatsapp (they come
 * from lib/contact), the second-row headings, a third or later second-row column.
 *
 * No link to a page that does not exist (D11.16; was D1.3's "left out"): a link
 * stored or defaulted with `live: false`, to a page that is not live yet
 * (components/site/sitePages), or tagged "Soon" is kept as a disabled entry,
 * `{ label, kind: 'disabled', tag }` with no href, its tag the stored one,
 * else today's, else "Soon". A Locations link keeps its tag: the stored `tag`,
 * else today's for that address (or, for a disabled one, that label).
 *
 * The merge is today's (`mergeFooterConfig`: a section that is missing, null or
 * an empty list keeps the default). Then each link must be a Koott page (by
 * lib/returnUrl's check) or an https: address, with a label; other links are
 * left out, and a second-row list left with no link keeps today's. A stored label
 * equal (ignoring case) to one of today's shows today's words, so a seeded CMS
 * renders today's footer; other labels show as typed.
 */

import { mergeFooterConfig } from '@/data/footerConfig';
import { safeHref } from '@/lib/safeHref';
import { isLiveHref } from '../sitePages';
import {
  ADDRESS, BOTTOM_POLICY_LABELS, COMPANY, COPYRIGHT, CRISIS, FIND_HELP, HELPLINE, KOOTT_LINKS, LEGAL_LINKS,
  POLICY_LINKS, SOCIALS, SUPPORT_LINKS,
} from './footerLinks';

/** The social icons the view can draw. */
export const SOCIAL_ICONS = ['instagram', 'facebook', 'youtube', 'linkedin'];

/** Second-row links that belong under "Support" (by path). */
export const SUPPORT_PATHS = ['/get-in-touch', '/faq'];

/** The XML sitemap is a file, not a page: a plain link (the HTML one, /site-map, is a page, D6.4b). */
const PLAIN_PATHS = new Set(['/sitemap.xml']);

/**
 * A stored href as the footer may link it, or null (the check is lib/safeHref's,
 * shared with About and FAQ, story 6.1).
 *   { href: '/faq', kind: 'page' }            a Koott page (next/link)
 *   { href: '/sitemap.xml', kind: 'plain' }   a Koott file (plain <a>)
 *   { href: 'https://…', kind: 'external' }   another site, https only (plain <a>)
 */
export function footerHref(raw) {
  const safe = safeHref(raw);
  if (!safe) return null;
  if (safe.external) return { href: safe.href, kind: 'external' };
  return { href: safe.href, kind: PLAIN_PATHS.has(safe.href.split(/[?#]/)[0]) ? 'plain' : 'page' };
}

const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** Earlier seeds' labels that are not today's, in their sentence-case words (story 2.1). */
const LEGACY_WORDS = ['Blogs', "Help – FAQ's", 'For therapists', 'Join us'];

/** Today's words for each label and heading, keyed in lower case. */
const DEFAULT_WORDS = (() => {
  const ours = [
    ...FIND_HELP.flatMap((g) => [g.title, ...g.links.map((l) => l.label)]),
    ...KOOTT_LINKS, ...SUPPORT_LINKS, ...LEGAL_LINKS, ...POLICY_LINKS,
  ].map((l) => (typeof l === 'string' ? l : l.label));
  const words = new Map(LEGACY_WORDS.map((w) => [w.toLowerCase(), w]));
  for (const w of ours) words.set(w.toLowerCase(), w);
  return words;
})();

/** A stored label in the footer's words: today's when it is today's (any case), else as typed. */
export function footerLabel(raw) {
  const t = text(raw);
  if (!t) return null;
  return DEFAULT_WORDS.get(t.toLowerCase()) ?? t;
}

const pathOf = (href) => (href.split(/[?#]/)[0].replace(/(.)\/+$/, '$1'));

/** Today's tag per address (Locations: "Live", "Soon", "Worldwide"). */
const DEFAULT_TAGS = new Map(FIND_HELP.flatMap((g) => g.links.filter((l) => l.tag).map((l) => [l.href, l.tag])));
/** Today's tag per label, for a disabled link (stored before D11.16 at another address). */
const DEFAULT_LABEL_TAGS = new Map(FIND_HELP.flatMap((g) => g.links.filter((l) => l.tag).map((l) => [l.label.toLowerCase(), l.tag])));

/**
 * Today's links that have no page (live: false), by label: a stored link with one
 * of these labels is disabled too, whatever address an earlier seed stored for it
 * (Calicut and Kochi went to the online city pages, the three policies to other
 * policies; D11.16), until its page is live in sitePages.
 */
const NO_PAGE_LABELS = new Set(
  [...FIND_HELP.flatMap((g) => g.links), ...KOOTT_LINKS, ...SUPPORT_LINKS, ...LEGAL_LINKS, ...POLICY_LINKS]
    .filter((l) => l.live === false)
    .map((l) => l.label.toLowerCase()),
);

/** The tag a link with no page carries when it has none (Figma's violet "Soon"). */
export const SOON = 'Soon';

const isSoon = (tag) => typeof tag === 'string' && /^\s*soon\s*$/i.test(tag);

/** A link with no page: its words and tag, no href (D11.16). */
const disabled = (label, tag) => ({ label, kind: 'disabled', tag: tag || SOON });

/**
 * One stored { label, href, live?, tag? } as a view link: disabled when it has
 * no page (live: false, a page not live yet, or tagged "Soon"); null when it is
 * unusable (no label, or an address the footer may not link).
 */
function link(stored) {
  if (!stored || typeof stored !== 'object') return null;
  const label = footerLabel(stored.label);
  if (!label) return null;
  const target = footerHref(stored.href);
  const storedTag = text(stored.tag);
  const defaultTag = (target && DEFAULT_TAGS.get(pathOf(target.href))) ?? DEFAULT_LABEL_TAGS.get(label.toLowerCase());
  const noPage = stored.live === false || NO_PAGE_LABELS.has(label.toLowerCase());
  if (noPage || (target && !isLiveHref(target.href)) || isSoon(storedTag)) {
    return disabled(label, storedTag ?? defaultTag);
  }
  if (!target) return null;
  const tag = target.kind === 'page' ? (storedTag ?? DEFAULT_TAGS.get(pathOf(target.href))) : null;
  return tag ? { label, ...target, tag } : { label, ...target };
}

/** A link that opens a page (not a disabled one). */
const opens = (l) => l && l.kind !== 'disabled';

const links = (list) => (Array.isArray(list) ? list.map(link).filter(Boolean) : []);

const isBottomPolicy = (l) => BOTTOM_POLICY_LABELS.some((b) => b.toLowerCase() === l.label.toLowerCase());

/** Today's links as view links (its `plain` flag → kind; tags kept); a link with no page is disabled. */
const asView = (list) => list.map((l) => (l.live === false || !isLiveHref(l.href) || isSoon(l.tag)
  ? disabled(l.label, l.tag)
  : { label: l.label, href: l.href, kind: l.plain ? 'plain' : 'page', ...(l.tag ? { tag: l.tag } : {}) }));

const DEFAULT_SUPPORT_PAGES = asView(SUPPORT_LINKS.filter((l) => !l.sitemap));

/** Today's footer, as the view draws it: live links only, sections with none left out. */
export const DEFAULT_CONTENT = Object.freeze({
  findHelp: FIND_HELP.map((g) => ({ title: g.title, links: asView(g.links) })).filter((g) => g.links.length),
  koott: asView(KOOTT_LINKS),
  support: asView(SUPPORT_LINKS),
  legal: asView(LEGAL_LINKS),
  policies: asView(POLICY_LINKS),
  socials: SOCIALS.map((s) => ({ icon: s.icon, label: s.label, href: s.href })),
  copyright: COPYRIGHT,
  crisis: CRISIS,
  helpline: HELPLINE,
  company: COMPANY,
  address: ADDRESS,
});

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
    : DEFAULT_CONTENT.koott;
  const supportPages = aboutLinks
    ? aboutLinks.filter((l) => l.kind === 'page' && SUPPORT_PATHS.includes(pathOf(l.href)))
    : DEFAULT_SUPPORT_PAGES;

  const terms = lower.length > 1 ? links(lower[1]?.links) : [];
  const legal = terms.filter((l) => !isBottomPolicy(l));
  const policies = terms.filter(isBottomPolicy);
  // Join us (Figma draws none): shown when it is not already one of About Koott's addresses.
  const join = link(cfg.join);
  const joins = opens(join) && !koottPages.some((l) => l.href === join.href) ? [join] : [];
  const storedSitemap = opens(link(cfg.sitemap)) ? link(cfg.sitemap) : null;
  const sitemap = storedSitemap
    ? storedSitemap
    : DEFAULT_CONTENT.support[DEFAULT_CONTENT.support.length - 1];

  const brand = cfg.brand && typeof cfg.brand === 'object' ? cfg.brand : {};
  const address = Array.isArray(brand.address) ? brand.address.map(text).filter(Boolean) : [];

  return {
    findHelp: findHelp(cfg.columns),
    koott: [...koottPages, ...joins],
    support: [...supportPages, sitemap],
    legal: legal.length ? legal : DEFAULT_CONTENT.legal,
    policies: policies.length ? policies : DEFAULT_CONTENT.policies,
    socials: socials(cfg.socials),
    copyright: text(cfg.copyright) ?? DEFAULT_CONTENT.copyright,
    crisis: text(cfg.crisis) ?? DEFAULT_CONTENT.crisis,
    helpline: text(cfg.helpline) ?? DEFAULT_CONTENT.helpline,
    company: text(brand.company) ?? DEFAULT_CONTENT.company,
    address: address.length ? address : DEFAULT_CONTENT.address,
  };
}
