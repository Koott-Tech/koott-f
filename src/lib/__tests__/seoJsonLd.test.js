/** @jest-environment jsdom */
// Story 15.1, req 6: CMS text can't break out of a JSON-LD block.
import { renderToStaticMarkup } from 'react-dom/server';
import { JsonLd, articleJsonLd, jobPostingJsonLd, jsonLdString } from '@/lib/seo';

const ATTACK = '</script><script>alert(1)</script>';

describe('jsonLdString', () => {
  it('escapes <, >, & and U+2028/U+2029 and still parses to the same value', () => {
    const data = { name: `a ${ATTACK} & b \u2028 c \u2029 d` };
    const out = jsonLdString(data);
    expect(out).not.toMatch(/[<>&\u2028\u2029]/);
    expect(out).toContain('\\u003c/script\\u003e');
    expect(JSON.parse(out)).toEqual(data);
  });

  it('handles null and plain values', () => {
    expect(jsonLdString(null)).toBe('null');
    expect(jsonLdString(undefined)).toBe('null');
    expect(JSON.parse(jsonLdString({ n: 1, s: 'ok' }))).toEqual({ n: 1, s: 'ok' });
  });
});

describe('<JsonLd>', () => {
  const render = (data) => renderToStaticMarkup(<JsonLd data={data} />);

  it.each([
    ['a blog post', articleJsonLd({ title: ATTACK, excerpt: ATTACK, author_name: ATTACK }, '/blog/x')],
    ['a job', jobPostingJsonLd({ title: ATTACK, description: ATTACK, location: 'Kochi' }, '/jobs/x')],
  ])('keeps %s with "</script><script>" in its title to one script', (_, data) => {
    const html = render(data);
    expect(html.match(/<script/g)).toHaveLength(1);
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    expect(html).not.toContain('alert(1)</script>');

    // In a real document: one script element, no second one created, and the
    // JSON still reads back with the original title.
    document.body.innerHTML = html;
    const scripts = document.querySelectorAll('script');
    expect(scripts).toHaveLength(1);
    expect(scripts[0].type).toBe('application/ld+json');
    const parsed = JSON.parse(scripts[0].textContent);
    expect(parsed.headline || parsed.title).toBe(ATTACK);
  });
});
