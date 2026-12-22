// Makes production-text.json: the words of production's three assessment pages (story 5.1).
//
//   node src/components/features/assessments/__fixtures__/make-production-text.mjs <koott-frontend> [ref]
//
// It reads the ref (origin/price) with `git show` and changes nothing there:
//   - the four question and consent files are copied byte for byte into ../content, so
//     git's own id of each file is enough to compare them;
//   - the pages' intro, title, lead and closing words are cut out of each page.js, and the
//     flow's own sentences this site keeps out of AssessmentFlow.js.
// A sentence that is not found there stops the script.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const [repo, ref = 'origin/price'] = process.argv.slice(2);
if (!repo) throw new Error('usage: make-production-text.mjs <koott-frontend folder> [ref]');
const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' });
const show = (file) => git('show', `${ref}:${file}`);
const one = (text, re, what) => {
  const m = text.match(re);
  if (!m) throw new Error(`not found in production: ${what}`);
  return m[1];
};

const files = Object.fromEntries(['assessmentQuestions', 'big5Consent', 'dassConsent', 'kalyanaConsent']
  .map((f) => [f, git('rev-parse', `${ref}:src/lib/${f}.js`).trim()]));

const pages = Object.fromEntries(['big-five', 'dass-21', 'kalyana-raman'].map((slug) => {
  const src = show(`src/app/assessments/${slug}/page.js`);
  const intro = one(src, /intro=\{\[([\s\S]*?)\]\}/, `${slug} intro`);
  return [slug, {
    title: one(src, /\btitle="([^"]+)"/, `${slug} title`),
    intro: [...intro.matchAll(/<>([\s\S]*?)<\/>/g)].map((m) => m[1]),
    questionLead: src.match(/questionLead="([^"]+)"/)?.[1] ?? null,
    placeholder: src.match(/placeholder: '([^']+)'/)?.[1] ?? null,
    partnerLabel: src.match(/mb-1\.5">([^<]+)<\/span>\s*<div className="flex gap-2">/)?.[1] ?? null,
    doneMessage: one(src, /doneMessage="([^"]+)"/, `${slug} doneMessage`),
  }];
}));

const flow = show('src/components/AssessmentFlow.js').replace(/\s+/g, ' ');
const sentences = [
  'So your psychologist can reach you about this assessment.',
  'Tap any question to change your answer.',
  'Thank you. Please add your details so the report can be identified correctly. All fields are required.',
  'Your psychologist will go through the results with you in your session.',
  'This one is your choice and is not part of agreeing to the assessment. We record it as “I do not agree to this use” unless you tell your psychologist otherwise.',
];
for (const s of sentences) if (!flow.includes(s)) throw new Error(`not found in production: ${s}`);
const agree = one(flow, /(I have read and agree to the)\{' '\}/, 'consent sentence');
const consentLink = one(flow, /underline-offset-2">(Informed Consent)<\/button>\./, 'consent sentence');

fs.writeFileSync(new URL('./production-text.json', import.meta.url), `${JSON.stringify({
  from: `koott-frontend ${ref} ${git('rev-parse', ref).trim()}`, files, pages, sentences, agree: `${agree} ${consentLink}.`,
}, null, 2)}\n`);
