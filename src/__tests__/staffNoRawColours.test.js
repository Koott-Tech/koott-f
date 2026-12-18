/**
 * Story 16.2, requirement 5 (R16, OKR-5): the daily staff pages draw colours
 * only from BoardUI's tokens. In the folders and files below, no source file
 * (tests aside) may hold a hex colour, an rgb()/rgba()/hsl()/hsla() literal,
 * or a Tailwind palette colour class (bg-slate-50, text-emerald-700,
 * hover:border-rose-200/60, bg-white, text-black, …). BoardUI's semantic and
 * status classes are the colours: text-text-primary, bg-background-*,
 * border-separator-border, status-*, notification-*, accent-*, neutral-*,
 * utility-*, foreground-icon-*, button-*.
 *
 * Story 16.3 appends the content editors' folders to SCANNED; a folder or
 * file listed here stays listed.
 */
import fs from 'fs';
import path from 'path';

const SRC = path.join(__dirname, '..');

const SCANNED = [
  // 16.2: the daily pages and their parts
  'components/tasks',
  'components/training',
  'components/ops',
  'components/safety',
  'components/finance',
  'components/therapist/BlogReview.jsx',
  'app/finance',
  'app/psychologist',
  // 16.2: the kit parts that replaced components/ui
  'components/admin/kit/RowMenu.jsx',
  'components/admin/kit/RangePresetPicker.jsx',
  // 16.3a: the careers editor (CareerEditor beside the list) and its routes
  'components/admin/careers',
  'app/admin/careers',
  'app/hr/careers',
  // 16.3b: the blog editor (BlogEditorPage beside the list, DocumentStyleEditor
  // moved in from components/) and its routes
  'components/admin/blogs',
  'app/admin/blogs',
  'app/marketing/(shell)/blogs',
  // 16.3c: the Better Parenting and Assessment page builders (each beside its
  // list), the parts they share, and their routes
  'components/admin/betterParenting',
  'components/admin/assessmentPages',
  'components/admin/cms/builder',
  'app/admin/better-parenting',
  'app/admin/assessments',
  'app/marketing/(shell)/assessments',
  // 8.1: the plans screen and its route
  'components/admin/plans',
  'app/admin/plans',
  // 16.3d: the event page editor (beside the event pages list) and its routes
  'components/admin/eventPages',
  'app/admin/events-cms',
  'app/marketing/(shell)/events-cms',
];

/*
 * 16.3b: colours the blog editor writes INTO a post's HTML (inline styles and
 * classes on the quote, code, divider and highlight it makes). They are the
 * saved post, not the editor's screen: changing them changes what every post
 * saves (req 2, held by the DocumentStyleEditor output snapshot). Each is
 * named here with the file and the exact text; nothing else is let through,
 * and an entry that no longer matches fails the check below.
 */
const WRITTEN_INTO_POSTS = {
  'components/admin/blogs/DocumentStyleEditor.jsx': [
    "const QUOTE_STYLE = { borderLeft: '4px solid #d1d5db', color: '#4b5563' };",
    "const CODE_BACKGROUND = '#f3f4f6';",
    "const DIVIDER_CSS = 'border: none; border-top: 1px solid #e5e7eb; margin: 1.5rem 0;';",
    "const SLASH_QUOTE_HTML = '<blockquote class=\"border-l-4 border-gray-300 pl-4 italic my-4\">Quote</blockquote>';",
    "const SLASH_CODE_HTML = '<pre class=\"bg-gray-100 p-4 rounded-lg overflow-x-auto my-4\"><code>Code block</code></pre>';",
    "const DEFAULT_HIGHLIGHT = '#fde047';",
  ],
};

const PALETTE = 'slate|gray|grey|zinc|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const UTILITY = 'bg|text|border|border-[trblxyse]|ring|ring-offset|outline|from|via|to|fill|stroke|divide|shadow|decoration|accent|caret|placeholder';
// A class starts after a quote, a space, a backtick or a variant's colon, never
// inside a longer token (text-text-white and status-rose-background pass).
const START = '(?<![\\w-])';
const RULES = [
  ['hex colour', /#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3}(?:[0-9a-fA-F]{2})?)?(?![\w-])/g],
  ['rgb()/hsl() literal', /\b(?:rgba?|hsla?)\(/g],
  ['palette class', new RegExp(`${START}(?:${UTILITY})-(?:${PALETTE})-\\d{2,3}(?:\\/\\d+)?(?![\\w-])`, 'g')],
  ['white/black class', new RegExp(`${START}(?:${UTILITY})-(?:white|black)(?:\\/\\d+)?(?![\\w-])`, 'g')],
];

function files(rel) {
  const abs = path.join(SRC, rel);
  if (fs.statSync(abs).isFile()) return [abs];
  const out = [];
  for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
    const f = path.join(abs, e.name);
    if (e.isDirectory()) { if (e.name !== '__tests__') out.push(...files(path.relative(SRC, f))); continue; }
    if (/\.(js|jsx|ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name)) out.push(f);
  }
  return out;
}

/** Every raw colour in the scanned files: 'app/finance/page.js:12 palette class text-amber-800'. */
function rawColours(list = SCANNED) {
  const hits = [];
  for (const rel of list) {
    for (const f of files(rel)) {
      const kept = WRITTEN_INTO_POSTS[path.relative(SRC, f)] || [];
      fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
        if (kept.includes(line)) return;
        for (const [name, re] of RULES) {
          for (const m of line.matchAll(re)) hits.push(`${path.relative(SRC, f)}:${i + 1} ${name} ${m[0]}`);
        }
      });
    }
  }
  return hits;
}

test('every scanned folder and file exists', () => {
  for (const rel of SCANNED) expect(fs.existsSync(path.join(SRC, rel))).toBe(true);
});

test('each colour written into posts is still where it is named', () => {
  for (const [rel, lines] of Object.entries(WRITTEN_INTO_POSTS)) {
    const source = fs.readFileSync(path.join(SRC, rel), 'utf8').split('\n');
    for (const line of lines) expect(source).toContain(line);
  }
});

test('the daily staff pages use BoardUI colour tokens only', () => {
  expect(rawColours()).toEqual([]);
});

test('the check catches each kind of raw colour, and passes the tokens', () => {
  const probe = (text) => RULES.filter(([, re]) => [...text.matchAll(re)].length).map(([name]) => name);
  expect(probe('className="bg-slate-50 hover:text-emerald-700/80"')).toEqual(['palette class']);
  expect(probe("color: '#025545'")).toEqual(['hex colour']);
  expect(probe("rgb(0.1, 0.2, 0.3)")).toEqual(['rgb()/hsl() literal']);
  expect(probe('className="bg-white text-black/50"')).toEqual(['white/black class']);
  expect(probe('className="text-text-white bg-background-full text-status-rose-text bg-status-lime-background ring-border-focus-ring text-accent-700 bg-neutral-100"')).toEqual([]);
  expect(probe('href="#top" aria-describedby="x-add"')).toEqual([]);
});
