/** @jest-environment node */
/**
 * What app/[conditionSlug] tells Google of a page ported from koott.in, and where the
 * page's buttons go (story 8.2).
 */
import path from 'node:path';
import { generateMetadata } from '@/app/[conditionSlug]/page';
import sitemap from '@/app/sitemap';
import { KOOTT_STATIC_PAGES, STATIC_PAGE_SLUGS } from '@/data/koottStaticPages';
import { SERVICE_PAGE_SLUGS } from '@/data/servicePageSlugs';
import { whatsappUrl } from '@/lib/contact';
import { simplePageOf } from '@/lib/servicePage/adapters';
import { createResolver, loadRedirects } from '../../../e2e/old-addresses/resolve.mjs';

jest.mock('../../components/templates/ServicePage', () => ({ ServicePage: () => null }));

const SITE = 'https://www.koott.in';
const metaOf = (conditionSlug) => generateMetadata({ params: Promise.resolve({ conditionSlug }) });
const MADE_UP = { slug: 'made-up', group: 'MISSING', title: 'T', intro: 'I', sections: [] };

describe('a ported page\'s metadata is koott.in\'s', () => {
  afterEach(() => { delete KOOTT_STATIC_PAGES['made-up']; });

  test('its own canonical and no robots line, unless koott.in has them otherwise', async () => {
    KOOTT_STATIC_PAGES['made-up'] = { ...MADE_UP, seo: { title: 'A | Koott', description: '' } };
    expect(await metaOf('made-up')).toMatchObject({ title: { absolute: 'A | Koott' }, description: '', alternates: { canonical: `${SITE}/made-up` } });
    expect(await metaOf('made-up')).not.toHaveProperty('robots');
    KOOTT_STATIC_PAGES['made-up'].seo = { title: 'A | Koott', description: 'D', canonical: '/elsewhere', noindex: true };
    expect(await metaOf('made-up')).toMatchObject({ robots: 'noindex', alternates: { canonical: `${SITE}/elsewhere` }, openGraph: { url: `${SITE}/made-up` } });
  });

  test('the sitemap lists a page, but not one with noindex or another canonical', async () => {
    const env = { ...process.env };
    Object.assign(process.env, { NEXT_PUBLIC_ALLOW_INDEXING: 'true', NEXT_PUBLIC_SITE_URL: SITE });
    const realFetch = global.fetch;
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ data: [] }) }));
    const listed = async (seo) => {
      KOOTT_STATIC_PAGES['made-up'] = { ...MADE_UP, seo };
      return (await sitemap()).some((e) => e.url === `${SITE}/made-up`);
    };
    expect([await listed({}), await listed({ noindex: true }), await listed({ canonical: '/elsewhere' })]).toEqual([true, false, false]);
    process.env = env;
    global.fetch = realFetch;
  });
});

describe('the last pages that came from koott.in say to Google what koott.in says', () => {
  // As koott.in had them on 23 December 2026, but for one mistake: there /psychiatry and /psychotherapy
  // name /therapysession as the real page, which does not exist. Here each names itself (the user's yes).
  test.each([
    ['psychiatry', 'Best Online Malayali Psychiatry | Koott', 'Find caring support with a Malayali Psychologist. Get help for chronic illness with Psychiatry and start your journey to better mental health today!', '/psychiatry', undefined],
    ['psychotherapy', 'PSYCHOTHERAPY | Koott', 'Get expert Psychotherapy with a Malayali Psychologist who understands your culture. Improve your mental well-being and find the support you need today!', '/psychotherapy', undefined],
    ['general-issues', 'Online Counselling Kerala | Koott | No. 1 Malayali Counselling', "Don't struggle alone in Kerala. Get online therapy in Malayalam with Koott's #1 Malayali therapists. Start feeling better today!", '/general-issues', 'noindex'],
    ['malayali-therapists', 'Malayali Therapist for Relationship Struggles | Koott', 'Get confidential therapy in Malayalam! Book your appointment with a Koott Malayali therapist today. Start healing, feel better. Koott.in', '/malayali-therapists', 'noindex'],
    ['test', 'Koottukaari | Koott', '', '/test', 'noindex'],
  ])('/%s', async (slug, title, description, canonical, robots) => {
    const meta = await metaOf(slug);
    expect([meta.title.absolute, meta.description, meta.alternates.canonical, meta.robots]).toEqual([title, description, SITE + canonical, robots]);
  });
});

describe('every button and link of a ported page', () => {
  const ROOT = path.resolve(__dirname, '../../..');
  const { answerOf } = createResolver({ root: ROOT, redirects: loadRedirects(ROOT), servedSlugs: SERVICE_PAGE_SLUGS });
  const linksOf = (v) => (v && typeof v === 'object' ? [...(typeof v.href === 'string' ? [v.href] : []), ...Object.values(v).flatMap(linksOf)] : []);

  test.each(STATIC_PAGE_SLUGS)('/%s: an address served here with no redirect, a section of the page, or another site', (slug) => {
    const { sections } = simplePageOf(KOOTT_STATIC_PAGES[slug]);
    const ids = sections.map((s) => s.props.id).filter(Boolean);
    const dead = linksOf(sections).filter((href) => {
      if (href.startsWith('#')) return !ids.includes(href.slice(1));
      if (/^https:/.test(href)) return href.startsWith(SITE) || (/wa\.me/.test(href) && href !== whatsappUrl());
      const { hops, route } = answerOf(href);
      return hops.length > 0 || route.kind === 'missing';
    });
    expect(dead).toEqual([]);
  });
});
