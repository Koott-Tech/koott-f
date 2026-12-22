/** @jest-environment jsdom */
// Story 5.1: every word a client reads in the three assessments is production's.
// ../__fixtures__/production-text.json was cut out of koott-frontend's origin/price by
// ../__fixtures__/make-production-text.mjs (its header says how). The question and consent
// files are copies, so their git ids must be the ones production's files have.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { bigFive } from '../content/bigFive';
import { dass21 } from '../content/dass21';
import { kalyanaRaman } from '../content/kalyanaRaman';
import production from '../__fixtures__/production-text.json';

const dir = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(dir, file));
/** What `git rev-parse <ref>:<file>` prints for a file with these bytes. */
const gitId = (bytes) => crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');

test.each(Object.entries(production.files))('%s.js is production’s file, byte for byte', (file, id) => {
  expect(gitId(read(`content/${file}.js`))).toBe(id);
});

test.each([bigFive, dass21, kalyanaRaman])('$slug: title, intro, lead and closing words are production’s', (page) => {
  const theirs = production.pages[page.slug];
  expect(page.title).toBe(theirs.title);
  expect(page.intro.map((p) => renderToStaticMarkup(p))).toEqual(theirs.intro);
  expect(page.questionLead ?? null).toBe(theirs.questionLead);
  expect(page.placeholder ?? null).toBe(theirs.placeholder);
  expect(page.doneMessage).toBe(theirs.doneMessage);
});

test('the pages ask every question, in order, with production’s values', () => {
  const q = require('../content/assessmentQuestions');
  expect(bigFive.questions).toEqual(q.BFI_ITEMS.map((i) => ({ key: String(i.n), text: i.text })));
  expect(bigFive.questions).toHaveLength(44);
  expect(bigFive.options.map((o) => [o.value, o.label])).toEqual(q.BFI_SCALE.map((l, i) => [i + 1, l]));
  expect(dass21.questions).toEqual(q.DASS_ITEMS.map((i) => ({ key: String(i.n), text: i.text })));
  expect(dass21.questions).toHaveLength(21);
  expect(dass21.options.map((o) => [o.value, o.label])).toEqual(q.DASS_SCALE.map((l, i) => [i, l]));
  expect(kalyanaRaman.questions.map((x) => x.text)).toEqual(q.KR_DOMAINS.flatMap((d) => d.questions));
  expect(kalyanaRaman.questions).toHaveLength(30);
});

test('the flow’s own sentences are production’s', () => {
  const source = `${read('AssessmentFlow.jsx')}${read('ConsentSheet.jsx')}`;
  for (const sentence of [...production.sentences, production.agree, production.pages['kalyana-raman'].partnerLabel]) {
    expect(source).toContain(sentence);
  }
});
