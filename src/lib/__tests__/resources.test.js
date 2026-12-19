import { SITE_PAGES } from '@/components/site/sitePages';
import { CRISIS_LINES } from '@/data/screeners';
import {
  conditionLinks, crisisLinesOf, libraryPageOf, resourceTilesOf, sitemapGroupsOf, sitemapPageOf, supportKitPageOf,
  videoGroupsOf, videosOfDetails, videosPageOf,
} from '../resources';

const kinds = (p) => p.sections.map((s) => s.kind);

describe('the Resources pages are live (D6.4b)', () => {
  test('SITE_PAGES: content library, videos, support kit and the HTML sitemap', () => {
    expect(SITE_PAGES.contentLibrary).toEqual({ href: '/content-library', live: true });
    expect(SITE_PAGES.videos).toEqual({ href: '/videos', live: true });
    expect(SITE_PAGES.supportKit).toEqual({ href: '/support-kit', live: true });
    expect(SITE_PAGES.sitemap).toEqual({ href: '/site-map', live: true });
  });
});

describe('/content-library', () => {
  test('tiles to Articles, Videos, Free Assessments, Support Kit and Events', () => {
    const p = libraryPageOf();
    expect(kinds(p)).toEqual(['hero', 'serviceTiles', 'band']);
    // D11.16: /assessments is the paid page, so "Free Assessments" is a disabled tile (no page yet).
    expect(p.sections[1].props.items.map((t) => t.href)).toEqual(['/blog', '/videos', undefined, '/support-kit', '/event-list']);
    expect(p.sections[1].props.items[2]).toMatchObject({ label: 'Free Assessments', disabled: true });
  });
  test('a tile whose page is not live is not a link', () => {
    const items = resourceTilesOf([{ id: 'videos', label: 'Videos' }, { href: '/selfhelp', label: 'Self' }], { videos: { href: '/videos', live: false } });
    expect(items.map((t) => t.href)).toEqual([undefined, '/selfhelp']);
  });
});

describe('/support-kit', () => {
  test('the crisis card uses the site\'s existing helplines only', () => {
    expect(crisisLinesOf().map((l) => l.number)).toEqual(CRISIS_LINES.map((l) => l.number));
    const card = supportKitPageOf().sections[1].props.blocks[0];
    expect(card.kind).toBe('helpline');
    expect(card.lines).toEqual(crisisLinesOf());
  });
  test('free tools: assessments, the self-help guide, articles, conditions; then self-help', () => {
    const p = supportKitPageOf();
    expect(kinds(p)).toEqual(['hero', 'text', 'serviceTiles', 'text', 'band']);
    expect(p.sections[2].props.items.map((t) => t.href)).toEqual([undefined, '/selfhelp', '/blog', '/counselling']);
    expect(p.sections[2].props.items[0]).toMatchObject({ label: 'Free Assessments', disabled: true }); // D11.16
    expect(p.sections[3].props.blocks.at(-1)).toMatchObject({ kind: 'link', href: '/selfhelp' });
  });
});

describe('/videos: the therapists\' own videos', () => {
  const d = {
    first_name: 'Irene', cover_image_url: '/t/irene.webp',
    intro_video_url: 'https://youtu.be/abcdefg',
    profile_videos: [{ title: 'How I work', url: '/v/how.mp4', thumb: '/v/how.webp' }, { title: 'No url' }],
    profile_media: [{ type: 'video', title: 'Talk', url: 'https://vimeo.com/123', thumb: '' }, { type: 'article', title: 'A', url: '/a' }, { type: 'video', title: 'Again', url: '/v/how.mp4' }],
  };

  test('intro, profile videos, video media; no url left out, no duplicate, the photo as a missing still', () => {
    expect(videosOfDetails(d)).toEqual([
      { title: 'Meet Irene', url: 'https://youtu.be/abcdefg', thumb: '/t/irene.webp' },
      { title: 'How I work', url: '/v/how.mp4', thumb: '/v/how.webp', poster: undefined },
      { title: 'Talk', url: 'https://vimeo.com/123', thumb: '/t/irene.webp', poster: undefined },
    ]);
    expect(videosOfDetails(null)).toEqual([]);
    expect(videosOfDetails({})).toEqual([]);
  });

  test('one group per therapist with a video, in the rows\' order, with profile and booking links', () => {
    const rows = [{ id: 'b', name: 'B Nair', slug: 'b-nair' }, { id: 'a', name: 'Irene C', slug: 'irene-c' }];
    const groups = videoGroupsOf(rows, new Map([['a', d], ['b', { first_name: 'B' }]]));
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ id: 'a', name: 'Irene C', profileHref: expect.stringMatching(/^\/service-page\//) });
    expect(groups[0].bookHref).toMatch(/^\//);
    expect(groups[0].clips).toHaveLength(3);
  });

  test('the page: the grid, or (no video) a line with YouTube and the therapists', () => {
    expect(kinds(videosPageOf({ groups: [{ id: 'a', name: 'A', clips: [{ url: '/v.mp4', title: 'T' }] }] }))).toEqual(['hero', 'videoStories', 'band']);
    const empty = videosPageOf({ groups: [] });
    expect(kinds(empty)).toEqual(['hero', 'text', 'band']);
    expect(empty.sections[1].props.blocks.filter((b) => b.kind === 'link').map((b) => b.href))
      .toEqual(['https://www.youtube.com/@koott', '/book-malayali-psychologists']);
  });
});

describe('/site-map', () => {
  test('every group, live pages only, none empty, no address twice in a group', () => {
    const groups = sitemapGroupsOf();
    expect(groups.map((g) => g.title)).toEqual([
      'Koott', 'Experts', 'Services', 'Treatment Approaches', 'Conditions', 'Locations', 'Resources', 'About Koott', 'Policies',
    ]);
    for (const g of groups) {
      expect(g.links.length).toBeGreaterThan(0);
      expect(new Set(g.links.map((l) => l.href)).size).toBe(g.links.length);
      g.links.forEach((l) => expect(l.href).toMatch(/^\//));
    }
    const by = Object.fromEntries(groups.map((g) => [g.title, g.links.map((l) => l.href)]));
    expect(by.Experts[0]).toBe('/experts');
    expect(by.Services).toContain('/services/individual-therapy');
    expect(by.Services).toContain('/assessments');
    expect(by['Treatment Approaches']).toHaveLength(5);
    expect(by.Locations).toContain('/locations');
    expect(by.Resources).toEqual(['/content-library', '/blog', '/videos', '/support-kit', '/event-list']); // Free Assessments: no page (D11.16)
    expect(by.Policies).toEqual(['/agreement', '/refundpolicy', '/privacy-policy', '/terms-and-conditions']);
  });
  test('the condition pages in the menu\'s order and words', () => {
    const links = conditionLinks();
    expect(links[0]).toEqual({ label: 'Anxiety', href: '/anxiety-treatment' });
    expect(links.find((l) => l.href === '/adhd-treatment').label).toBe('ADHD');
  });
  test('the page links the XML sitemap too', () => {
    expect(sitemapPageOf().sections[1].props.more).toEqual({ label: expect.any(String), href: '/sitemap.xml' });
  });
});
