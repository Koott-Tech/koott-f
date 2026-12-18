/** @jest-environment jsdom */
/**
 * Story 16.3b (req 1): DocumentStyleEditor's toolbar moves onto BoardUI parts,
 * and the HTML it writes into a post must not change. This snapshot was taken
 * against the editor as it was before the restyle (src/components/DocumentStyleEditor.jsx
 * at hari-dev 24b817d), and must pass unchanged afterwards: the HTML a post
 * opens with, then after each command the toolbars, the slash menu and a paste
 * run on a known selection.
 *
 * jsdom has no execCommand (bold, lists, indent, undo use it in the browser):
 * stubbed to do nothing, so those steps hold the rest of the document; the
 * e2e capture spec (e2e/blogs-editor-calls.spec.mjs) covers them in Chrome.
 */
import { act, createRef } from 'react';
import { fireEvent, render } from '@testing-library/react';
import DocumentStyleEditor from '@/components/DocumentStyleEditor';
import fixture from '../../../../../e2e/support/fixtures/editors/blogs.json';

const IMAGE_BLOCK = '<div class="doc-editor-img-block" data-width="60%"><img src="/design/blog/reading-table.webp" alt="A reading table" width="800" height="600"></div>';
const START = `${fixture.record.content}${IMAGE_BLOCK}<h3></h3><p>Last line to change.</p>`;

beforeAll(() => {
  document.execCommand = () => false;
  document.queryCommandState = () => false;
  document.queryCommandSupported = () => false;
  // jsdom lays nothing out: the floating toolbar asks where the selection is.
  const box = () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 });
  Range.prototype.getBoundingClientRect = box;
  Range.prototype.getClientRects = () => [];
});

/**
 * Put the caret (or a selection) in the editor: the n-th element matching `css`
 * (negative: from the end), its first text from `from` to `to` (clamped to the text).
 */
function select(editor, css, n = 0, from = 0, to = from) {
  const all = editor.querySelectorAll(css);
  const el = all[n < 0 ? all.length + n : n];
  if (!el) throw new Error(`no ${css} #${n} in ${editor.innerHTML}`);
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const text = walker.nextNode();
  const range = document.createRange();
  if (text) {
    range.setStart(text, Math.min(from, text.length));
    range.setEnd(text, Math.min(to, text.length));
  } else {
    range.setStart(el, 0);
    range.setEnd(el, 0);
  }
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  editor.focus();
  document.dispatchEvent(new Event('selectionchange'));
}

function setup(content = START) {
  const ref = createRef();
  const changes = [];
  const utils = render(
    <div data-blog-cms-editor>
      <DocumentStyleEditor ref={ref} content={content} onChange={(html) => changes.push(html)} onImageUpload={async () => ({ success: false })} placeholder="Start writing... Type / for blocks" hideInsertImageBar scopeSelector="[data-blog-cms-editor]" />
    </div>,
  );
  const editor = utils.container.querySelector('.document-editor');
  return { ref, editor, changes, ...utils };
}

test('what the editor holds and writes, step by step, is unchanged', () => {
  const { ref, editor } = setup();
  const out = {};
  const step = (name, fn) => {
    act(() => { fn(); });
    out[name] = ref.current.getContent();
  };

  out['0 opened'] = ref.current.getContent();
  step('1 h2 on the first paragraph', () => { select(editor, 'p', 0, 0, 7); ref.current.setBlockType('h2'); });
  step('2 quote on the closing paragraph', () => { select(editor, 'p', 2, 0, 4); ref.current.setBlockType('quote'); });
  step('3 code block on the h3', () => { select(editor, 'h3', 0, 0, 2); ref.current.setBlockType('code'); });
  step('4 paragraph back from the blockquote', () => { select(editor, 'blockquote', 0, 0, 5); ref.current.setBlockType('p'); });
  step('5 centre a heading', () => { select(editor, 'h2', 1, 0, 4); ref.current.setAlignment('center'); });
  step('6 font size 24 on a list item', () => { select(editor, 'li', 0, 0, 8); ref.current.applyFontSize(24); });
  step('7 text colour', () => { select(editor, 'li', 1, 0, 7); ref.current.applyTextColor('#c0392b'); });
  step('8 highlight', () => { select(editor, 'li', 2, 0, 4); ref.current.applyHighlight('#fde047'); });
  step('9 checklist', () => { select(editor, 'li', 3, 0, 4); ref.current.insertChecklist(); });
  step('10 divider', () => { select(editor, 'p', 1, 0, 0); ref.current.insertDivider(); });
  step('11 image by URL', () => { select(editor, 'p', 0, 0, 0); ref.current.insertImageByUrl('https://cdn.koott.test/blog/new.webp'); });
  step('12 slash menu: quote', () => { select(editor, 'p', 0, 0, 0); ref.current.insertBlock('quote'); });
  step('13 slash menu: code', () => { select(editor, 'p', 0, 0, 0); ref.current.insertBlock('code'); });
  step('14 slash menu: h3', () => { select(editor, 'p', 0, 0, 0); ref.current.insertBlock('h3'); });
  step('15 slash menu: bullet list', () => { select(editor, 'p', 0, 0, 0); ref.current.insertBlock('ul'); });
  step('16 bold (execCommand: no-op in jsdom)', () => { select(editor, 'p', 0, 0, 3); ref.current.formatText('bold'); });

  expect(out).toMatchSnapshot();
});

test('a paste keeps structure and drops inline formatting, as before', () => {
  const { ref, editor, changes } = setup('<p>Start here.</p>');
  const paste = (html, text) => {
    act(() => { select(editor, 'p', -1, 99, 99); });
    const data = { 'text/html': html, 'text/plain': text };
    act(() => { fireEvent.paste(editor, { clipboardData: { getData: (k) => data[k] || '' } }); });
    return ref.current.getContent();
  };
  const out = {
    html: paste('<h2 style="color:red">Title</h2><p><b>Bold</b> and <span style="font-size:30px">big</span> <a href="https://x.test" target="_blank">link</a></p><h3><br></h3><script>x()</script><ul><li>One</li></ul>', 'Title'),
    bullets: paste('', '• First\n• Second\n\n1. One\n2. Two\n\nLine one\nLine two'),
  };
  expect(out).toMatchSnapshot();
  expect(changes.at(-1)).toBe(ref.current.getContent());
});

test('the editor’s own decorations on an image block', () => {
  const { ref } = setup(IMAGE_BLOCK);
  expect(ref.current.getContent()).toMatchSnapshot();
});
