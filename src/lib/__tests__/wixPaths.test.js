/**
 * koott.in's own (Wix) paths (decision U1, story D6.1): lib/wixPaths and
 * lib/blog/postHref are where every link, canonical and sitemap entry takes them.
 */
import { postHref, POST_BASE } from '@/lib/blog/postHref';
import {
  AGREEMENT_PATH, EVENT_BASE, EVENTS_PATH, REFUND_PATH, eventCanonicalPath, eventHref, eventsHref,
} from '@/lib/wixPaths';

describe('the Wix paths', () => {
  test('are koott.in\'s own', () => {
    expect([POST_BASE, EVENT_BASE, EVENTS_PATH, AGREEMENT_PATH, REFUND_PATH])
      .toEqual(['/post', '/event-details', '/event-list', '/agreement', '/refundpolicy']);
  });

  test('postHref: /post/<slug>, encoded; no slug, no link', () => {
    expect(postHref('ocd-self-test')).toBe('/post/ocd-self-test');
    expect(postHref(' a b ')).toBe('/post/a%20b');
    expect(postHref('')).toBeNull();
    expect(postHref(undefined)).toBeNull();
  });

  test('eventHref: /event-details/<slug>, encoded; no slug, no link', () => {
    expect(eventHref('pre-marital-workshop-march')).toBe('/event-details/pre-marital-workshop-march');
    expect(eventHref('a b')).toBe('/event-details/a%20b');
    expect(eventHref('  ')).toBeNull();
    expect(eventHref(null)).toBeNull();
  });

  test('eventsHref: Upcoming is the bare list, Past ?tab=past', () => {
    expect(eventsHref()).toBe('/event-list');
    expect(eventsHref('upcoming')).toBe('/event-list');
    expect(eventsHref('past')).toBe('/event-list?tab=past');
  });
});

describe('eventCanonicalPath', () => {
  test('no canonical_url: /event-details/<slug>', () => {
    expect(eventCanonicalPath({ slug: 'x' })).toBe('/event-details/x');
    expect(eventCanonicalPath({ slug: 'x', canonical_url: '  ' })).toBe('/event-details/x');
  });

  test('an old koott-f /events/<slug> canonical (absolute or a path) is read as the Wix path', () => {
    expect(eventCanonicalPath({ slug: 'x', canonical_url: 'https://www.koott.in/events/y' })).toBe('/event-details/y');
    expect(eventCanonicalPath({ slug: 'x', canonical_url: '/events/y/' })).toBe('/event-details/y');
  });

  test('koott.in\'s own other path is kept as a path; another site\'s address as written', () => {
    expect(eventCanonicalPath({ slug: 'x', canonical_url: 'https://www.koott.in/event-details/y' })).toBe('/event-details/y');
    expect(eventCanonicalPath({ slug: 'x', canonical_url: 'https://partner.example/talk' })).toBe('https://partner.example/talk');
  });

  test('a bare koott.in home is not a canonical for an event', () => {
    expect(eventCanonicalPath({ slug: 'x', canonical_url: 'https://www.koott.in/' })).toBe('/event-details/x');
  });
});
