/**
 * Story 6.2: the blog's pure parts. The server-side sanitiser (a post's text is
 * in the server HTML), the hub's numbered pages, the contents list, the post's
 * people and extras with and without koott-b 6.4's fields, the body shapes, the
 * date, and the fonts the old blog loaded.
 */
import fs from 'node:fs';
import path from 'node:path';
import { sanitizeHtmlString, sanitizeHtml } from '@/lib/sanitizeHtml';
import { PER_PAGE, parsePage, clampPage, pageHref, pageItems } from '@/lib/blog/page';
import { headingId, htmlText, tocFromHtml, tocFromBlocks } from '@/lib/blog/toc';
import {
  DEFAULT_BIO, authorOf, reviewerOf, keyPointsOf, isEditorsPick, primaryCategory, cardTag, bioLine,
} from '@/lib/blog/articleFields';
import { bodyOf, fromStructured, fromMarkdownish, inlineParts, splitLead } from '@/lib/blog/blocks';
import { formatBlogDate } from '@/lib/blog/date';

describe('sanitizeHtmlString (no DOM)', () => {
  it('keeps the allowed tags and attributes, re-quoted', () => {
    expect(sanitizeHtmlString('<p class="x" style="color:red">Hi <strong>there</strong></p>')).toBe('<p>Hi <strong>there</strong></p>');
    expect(sanitizeHtmlString("<a href='/faq' title=Faq>FAQ</a>")).toBe('<a href="/faq" title="Faq">FAQ</a>');
    expect(sanitizeHtmlString('<a href="https://x.org" target="_blank">x</a>')).toBe('<a href="https://x.org" target="_blank" rel="noopener noreferrer">x</a>');
    expect(sanitizeHtmlString('<img src="https://i.org/a.png" alt="A" onerror="x()">')).toBe('<img src="https://i.org/a.png" alt="A" loading="lazy">');
  });

  it('drops scripts, styles, iframes and forms with what is inside them', () => {
    expect(sanitizeHtmlString('<p>a</p><script>alert(1)</script><style>p{}</style><iframe src="x"></iframe><p>b</p>')).toBe('<p>a</p><p>b</p>');
    expect(sanitizeHtmlString('<form><input name=a><p>in</p></form>ok')).toBe('ok');
    expect(sanitizeHtmlString('<svg><script>x</script><svg>y</svg></svg>z')).toBe('z');
  });

  it('checks addresses after decoding their entities', () => {
    expect(sanitizeHtmlString('<a href="javascript:alert(1)">x</a>')).toBe('<a>x</a>');
    expect(sanitizeHtmlString('<a href="&#106;avascript:alert(1)">x</a>')).toBe('<a>x</a>');
    expect(sanitizeHtmlString('<a href="jav&#x09;ascript:x">x</a>')).toBe('<a>x</a>');
    expect(sanitizeHtmlString('<img src="data:text/html,x">')).toBe('');
    expect(sanitizeHtmlString('<img src="javascript:x" alt=a>')).toBe('');
    expect(sanitizeHtmlString('<a href="/a?x=1&amp;y=2">q</a>')).toBe('<a href="/a?x=1&amp;y=2">q</a>');
  });

  it('unwraps unknown tags, drops comments, escapes stray brackets, and closes what was left open', () => {
    expect(sanitizeHtmlString('<div><font color=red>Hi</font></div>')).toBe('<div>Hi</div>');
    expect(sanitizeHtmlString('a <!-- secret --> b')).toBe('a  b');
    expect(sanitizeHtmlString('1 < 2 & 3 > 2')).toBe('1 &lt; 2 &amp; 3 &gt; 2');
    expect(sanitizeHtmlString('<p>&nbsp;caf&eacute; &amp; tea</p>')).toBe('<p>&nbsp;caf&eacute; &amp; tea</p>');
    expect(sanitizeHtmlString('<ul><li><em>one</li></ul></p>')).toBe('<ul><li><em>one</em></li></ul>');
    expect(sanitizeHtmlString('<p onclick="x" <script>')).toBe('<p></p>');
    expect(sanitizeHtmlString('<p title="a>b">x')).toBe('<p>x</p>');
  });

  it('is what sanitizeHtml gives on the server', () => {
    expect(sanitizeHtml('<h2>Why</h2><p>Because</p>')).toBe('<h2>Why</h2><p>Because</p>');
    expect(sanitizeHtml('   ')).toBe('');
  });
});

describe('the hub pages (lib/blog/page)', () => {
  it('reads ?page as a whole number from 1, else 1', () => {
    expect(PER_PAGE).toBe(20); // koott.in's hub size (D6.2)
    expect(parsePage('3')).toBe(3);
    expect(parsePage(['4', '5'])).toBe(4);
    for (const bad of [undefined, '', '0', '-2', '1.5', 'abc', '2abc', '9999999']) expect(parsePage(bad)).toBe(1);
  });

  it('clamps to the last page and writes page 1 as the bare address', () => {
    expect(clampPage(99, 14)).toBe(14);
    expect(clampPage(2, 0)).toBe(1);
    expect(pageHref('/blog', 1)).toBe('/blog');
    expect(pageHref('/blog', 3)).toBe('/blog?page=3');
    expect(pageHref('/blog', 2, { topic: 'ocd' })).toBe('/blog?topic=ocd&page=2');
  });

  it('lists the page numbers as Figma draws them, with gaps', () => {
    expect(pageItems(1, 12)).toEqual([1, 2, 3, 'gap', 12]);
    expect(pageItems(6, 12)).toEqual([1, 'gap', 5, 6, 7, 'gap', 12]);
    expect(pageItems(12, 12)).toEqual([1, 'gap', 10, 11, 12]);
    expect(pageItems(3, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageItems(1, 1)).toEqual([1]);
  });
});

describe('the contents list (lib/blog/toc)', () => {
  it('gives every h2 a unique id, in any script', () => {
    const used = new Set();
    expect(headingId('What is stress?', used)).toBe('what-is-stress');
    expect(headingId('What is stress!', used)).toBe('what-is-stress-2');
    expect(headingId('മാനസിക ആരോഗ്യം', used)).toBe('മാനസിക-ആരോഗ്യം');
    expect(headingId('???', used)).toBe('section-4');
  });

  it('reads h2s from HTML and from blocks', () => {
    const { html, items } = tocFromHtml('<p>a</p><h2>One &amp; two</h2><h3>x</h3><h2><strong>Three</strong></h2><h2> </h2>');
    expect(items).toEqual([{ id: 'one-two', text: 'One & two' }, { id: 'three', text: 'Three' }]);
    expect(html).toBe('<p>a</p><h2 id="one-two">One &amp; two</h2><h3>x</h3><h2 id="three"><strong>Three</strong></h2><h2> </h2>');
    expect(htmlText('<b>a</b>&nbsp;b&#39;s')).toBe("a b's");
    const b = tocFromBlocks([{ type: 'p', parts: ['x'] }, { type: 'h2', text: 'Signs' }]);
    expect(b.items).toEqual([{ id: 'signs', text: 'Signs' }]);
    expect(b.blocks[1]).toEqual({ type: 'h2', text: 'Signs', id: 'signs' });
  });
});

describe("a post's people and extras (lib/blog/articleFields)", () => {
  const author = { slug: 'asha', name: 'Asha', title: 'Psychologist', bio: null, avatar_url: '/a.webp', profile_path: '/members-area/asha/profile' };

  it('reads 6.4 fields when they are there', () => {
    const post = {
      author, verified_by: { ...author, slug: 'v', name: 'Vinu', profile_path: null }, is_editors_pick: true,
      key_points: [' One ', '', 'Two'], category_refs: [{ slug: 'stress', label: 'Stress', path: '/blog/categories/stress' }],
    };
    expect(authorOf(post)).toMatchObject({ name: 'Asha', href: '/members-area/asha/profile', avatarUrl: '/a.webp' });
    expect(reviewerOf(post)).toMatchObject({ name: 'Vinu', href: '/members-area/v/profile' });
    expect(keyPointsOf(post)).toEqual(['One', 'Two']);
    expect(isEditorsPick(post)).toBe(true);
    expect(primaryCategory(post)).toEqual({ slug: 'stress', label: 'Stress', href: '/blog/categories/stress' });
    expect(bioLine(authorOf(post))).toBe('Psychologist');
  });

  it('makes nothing up without them (before 0050 / 0042)', () => {
    const post = { author_name: 'Koott Team', categories: ['', 'Anxiety'], is_editors_pick: 'yes' };
    expect(authorOf(post)).toEqual({ name: 'Koott Team', slug: null, title: null, bio: null, avatarUrl: null, href: null });
    expect(reviewerOf(post)).toBeNull();
    expect(keyPointsOf(post)).toEqual([]);
    expect(isEditorsPick(post)).toBe(false);
    expect(primaryCategory(post)).toBeNull();
    expect(cardTag(post)).toBe('Anxiety');
    expect(bioLine(authorOf(post))).toBe(DEFAULT_BIO);
    expect(authorOf({})).toBeNull();
    expect(authorOf({ author: { name: 'X', profile_path: '//evil.org' } }).href).toBeNull();
  });
});

describe("a post's body (lib/blog/blocks)", () => {
  it('prefers HTML, sanitised on the server', () => {
    expect(bodyOf({ content: '<p>Hi</p><script>x</script>', structured_content: [{ type: 'paragraph', text: 'no' }] }))
      .toEqual({ kind: 'html', html: '<p>Hi</p>' });
  });

  it('reads the old block types and the 12 Dec ones, dropping empty and unsafe ones', () => {
    const blocks = fromStructured([
      { type: 'heading', level: 2, text: 'Signs' },
      { type: 'paragraph', text: 'See [our guide](/faq) or [this](javascript:x).' },
      { type: 'image', src: 'javascript:x' },
      { type: 'list', items: ['a', '', { text: 'b' }] },
      { type: 'pull_quote', segments: [{ text: 'Stress is ' }, { text: 'not', accent: true }] },
      { type: 'checklist', items: [{ title: 'Sleep', text: 'Seven hours' }, {}] },
      { type: 'tips', items: ['Walk'] },
      { type: 'disclaimer', text: '' },
      { type: 'spacer' },
    ]);
    expect(blocks).toEqual([
      { type: 'h2', text: 'Signs' },
      { type: 'p', parts: ['See ', { text: 'our guide', href: '/faq' }, ' or ', 'this', '.'] },
      { type: 'ul', items: [['a'], ['b']] },
      { type: 'pull_quote', segments: [{ text: 'Stress is ', accent: false }, { text: 'not', accent: true }] },
      { type: 'checklist', items: [{ title: 'Sleep', text: 'Seven hours' }] },
      { type: 'tips', items: [{ title: 'Walk', text: '' }] },
    ]);
  });

  it('puts pull quotes in a row into one card, a line each', () => {
    const blocks = fromStructured([
      { type: 'pull_quote', segments: [{ text: 'A ' }, { text: 'b', accent: true }] },
      { type: 'pull_quote', text: 'C' },
      { type: 'paragraph', text: 'x' },
      { type: 'pull_quote', text: 'D' },
    ]);
    expect(blocks[0]).toEqual({
      type: 'pull_quote',
      segments: [{ text: 'A ', accent: false }, { text: 'b', accent: true }],
      lines: [[{ text: 'A ', accent: false }, { text: 'b', accent: true }], [{ text: 'C', accent: false }]],
    });
    expect(blocks[2]).toEqual({ type: 'pull_quote', segments: [{ text: 'D', accent: false }] });
  });

  it('reads markdown-ish text, and splits off the opening paragraph', () => {
    const blocks = fromMarkdownish('Intro\n## Why\n- one\n\n- two\n![a](https://x.org/a.png)');
    expect(blocks).toEqual([
      { type: 'p', parts: ['Intro'] }, { type: 'h2', text: 'Why' }, { type: 'ul', items: [['one'], ['two']] },
      { type: 'img', src: 'https://x.org/a.png', alt: 'a', caption: null },
    ]);
    expect(inlineParts('[w](www.koott.in)')).toEqual([{ text: 'w', href: 'https://www.koott.in' }]);
    expect(splitLead({ kind: 'blocks', blocks }).lead.blocks).toHaveLength(1);
    expect(splitLead({ kind: 'html', html: '<p>a</p><h2>b</h2>' })).toEqual({ lead: { kind: 'html', html: '<p>a</p>' }, rest: { kind: 'html', html: '<h2>b</h2>' } });
    expect(splitLead({ kind: 'html', html: '<h2>b</h2>' }).lead).toBeNull();
  });
});

describe('dates', () => {
  it('writes a post date as Figma does, in India time', () => {
    expect(formatBlogDate('2026-11-30T05:00:00Z')).toBe('30 Nov 2026');
    expect(formatBlogDate('2026-09-01T20:00:00Z')).toBe('2 Sep 2026');
    expect(formatBlogDate('nope')).toBe('');
    expect(formatBlogDate(null)).toBe('');
  });
});

describe('fonts', () => {
  it('no file in src/ loads the old blog fonts (Work Sans, Mulish, Jost)', () => {
    const root = path.resolve(__dirname, '../../..');
    const hits = [];
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== '__tests__') walk(p); } else if (/\.(js|jsx|ts|tsx|css)$/.test(e.name) && /Work[ +]Sans|Mulish|\bJost\b/.test(fs.readFileSync(p, 'utf8'))) hits.push(path.relative(root, p));
    });
    walk(path.join(root, 'src'));
    expect(hits).toEqual([]);
  });
});
