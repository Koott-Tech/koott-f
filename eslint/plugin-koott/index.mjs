// A small in-repo ESLint plugin.
//
// The one API client (story 1.2, AD-6): outside src/lib/api/, code may not
//   koott/one-api-client     call fetch() on a URL built from a base (that is
//                            koott-b: add a named function to lib/api/public,
//                            client or staff), import the old wrappers
//                            (lib/backendApi, staffApi, blogApi, careerApi,
//                            contentApi, requestCache, api.js), or read the API
//                            URL settings (process.env.NEXT_PUBLIC_*_URL other
//                            than the site's own, API_INTERNAL_URL) — only
//                            lib/api/config reads those.
// No allow-list: the code has none of these.
//
// The style guard (story 1.1). Outside
// src/styles/, code may not add
//   koott/no-raw-colour      a raw hex colour (#1C241F, bg-[#fff], '#fff8') —
//                            use a token from src/styles/tokens.css
//   koott/no-important       an !important
//   koott/no-injected-style  a <style dangerouslySetInnerHTML> — use a CSS
//                            module or Tailwind with the token utilities
//
// The code that already does these is recorded, file by file and rule by rule,
// in eslint/style-guard-allowlist.json. A file may hold up to its recorded
// count; one more and every occurrence in it is an error, so the list can only
// shrink. scripts/lint/style-guard.mjs (run by `npm run lint`) checks the list
// against the code, lowers it with --prune when code gets cleaner, and prints
// the raw-colour count.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const ALLOWLIST_PATH = path.join(ROOT, 'eslint/style-guard-allowlist.json');

/** #rgb, #rgba, #rrggbb, #rrggbbaa as a whole token; not an HTML entity (&#8377;). */
export const HEX_RE = /(?<![&\w])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;
export const IMPORTANT_RE = /!\s*important\b/gi;

export const RULES = ['no-raw-colour', 'no-important', 'no-injected-style'];

/** Where the guard applies: code outside src/styles/, tests left out (their colours are fixtures). */
export const GUARD_FILES = ['src/**/*.{js,jsx,mjs,cjs,ts,tsx}'];
export const GUARD_IGNORES = ['src/styles/**', '**/__tests__/**', '**/*.test.*', '**/*.spec.*'];

let cache;
/** The recorded allowances: { [repo-relative path]: { [rule]: count } }. */
export function readAllowlist() {
  if (cache === undefined) {
    cache = fs.existsSync(ALLOWLIST_PATH) ? JSON.parse(fs.readFileSync(ALLOWLIST_PATH, 'utf8')).files || {} : {};
  }
  return cache;
}

export const relPath = (filename) => path.relative(ROOT, filename).split(path.sep).join('/');

/** Every match of `re` in `text`, as [index, text] pairs. */
export function matches(re, text) {
  const out = [];
  re.lastIndex = 0;
  let m;
  while ((m = re.exec(text))) out.push([m.index, m[0]]);
  return out;
}

// Each rule collects its occurrences and reports them at the end of the file:
// all of them when the file has more than the allow-list lets it keep (or in
// count mode, used by the script), none otherwise.
function guardRule(name, description, collect) {
  return {
    meta: {
      type: 'problem',
      docs: { description },
      schema: [{ type: 'object', properties: { count: { type: 'boolean' } }, additionalProperties: false }],
      messages: {
        found: '{{what}}: {{why}} ({{file}} may keep {{allowed}}, has {{found}}; see eslint/plugin-koott).',
      },
    },
    create(context) {
      const countMode = Boolean(context.options[0]?.count);
      const found = [];
      const visitors = collect(found, context);
      return {
        ...visitors,
        'Program:exit'() {
          const file = relPath(context.filename);
          const allowed = readAllowlist()[file]?.[name] ?? 0;
          if (!countMode && found.length <= allowed) return;
          for (const f of found) {
            context.report({
              loc: f.loc,
              messageId: 'found',
              data: { what: f.what, why: f.why, file, allowed: String(allowed), found: String(found.length) },
            });
          }
        },
      };
    },
  };
}

/** Where in the source a match inside a string or template chunk sits. */
function locOf(context, node, offsetInSource) {
  const start = node.range[0] + offsetInSource;
  return { start: context.sourceCode.getLocFromIndex(start), end: context.sourceCode.getLocFromIndex(start + 1) };
}

function stringScanner(re, what, why) {
  return (found, context) => {
    const scan = (node, text) => {
      // Offsets are found in the node's source text, so each report points at its match.
      const source = context.sourceCode.getText(node);
      const inSource = matches(re, source);
      const inText = matches(re, text);
      (inSource.length === inText.length ? inSource : inText.map(([, t]) => [0, t])).forEach(([i, t]) => {
        found.push({ loc: locOf(context, node, i), what: what(t), why });
      });
    };
    return {
      Literal(node) {
        if (typeof node.value === 'string') scan(node, node.value);
      },
      TemplateElement(node) {
        scan(node, node.value.raw);
      },
    };
  };
}


// ---- koott/one-api-client (story 1.2) ------------------------------------------

/** Where the one-client rule applies: src outside lib/api, tests left out (they set the env). */
export const API_CLIENT_FILES = ['src/**/*.{js,jsx,mjs,cjs,ts,tsx}'];
export const API_CLIENT_IGNORES = ['src/lib/api/**', '**/__tests__/**', '**/*.test.*', '**/*.spec.*'];

const OLD_MODULE_RE = /(?:^|\/)(?:backendApi|staffApi|blogApi|careerApi|contentApi|requestCache)(?:\.js)?$|(?:^|\/)lib\/api\.js$/;
/** The API URL settings. NEXT_PUBLIC_SITE_URL / APP_URL (this site) and SUPABASE_URL are not koott-b. */
const NOT_API_URLS = new Set(['NEXT_PUBLIC_SITE_URL', 'NEXT_PUBLIC_APP_URL', 'NEXT_PUBLIC_SUPABASE_URL']);
export const isApiUrlSetting = (name) => (/^NEXT_PUBLIC_\w*_URL$/.test(name) && !NOT_API_URLS.has(name))
  || name === 'API_INTERNAL_URL' || name === 'BACKEND_INTERNAL_URL';
/** A base-looking name: API, BACKEND, apiBase, baseUrl, backendUrl … */
const BASE_NAME_RE = /api|backend|base/i;

/** True when a fetch() URL is built from a base: `${API}/x`, API + '/x', baseUrl, `${base}/x`. */
function builtFromBase(node) {
  if (!node) return false;
  if (node.type === 'TemplateLiteral') return node.quasis[0].value.cooked === '' && node.expressions.length > 0;
  if (node.type === 'BinaryExpression' && node.operator === '+') return builtFromBase(node.left);
  if (node.type === 'Identifier') return BASE_NAME_RE.test(node.name);
  if (node.type === 'MemberExpression') return builtFromBase(node.object);
  return false;
}

const oneApiClient = {
  meta: {
    type: 'problem',
    docs: { description: 'One koott-b client: no other fetch path, old wrapper or API URL setting outside src/lib/api (story 1.2)' },
    schema: [],
    messages: {
      fetch: 'fetch() to koott-b outside src/lib/api: add a named function to lib/api/public, client or staff (story 1.2).',
      oldModule: '{{source}} is gone: import from lib/api/public, client or staff (story 1.2).',
      env: 'process.env.{{name}} is read only in src/lib/api/config (story 1.2).',
    },
  },
  create(context) {
    const checkSource = (node, source) => {
      if (typeof source === 'string' && OLD_MODULE_RE.test(source)) context.report({ node, messageId: 'oldModule', data: { source } });
    };
    return {
      ImportDeclaration(node) { checkSource(node, node.source.value); },
      ImportExpression(node) { if (node.source.type === 'Literal') checkSource(node, node.source.value); },
      ExportNamedDeclaration(node) { if (node.source) checkSource(node, node.source.value); },
      ExportAllDeclaration(node) { checkSource(node, node.source.value); },
      CallExpression(node) {
        const { callee } = node;
        if (callee.type === 'Identifier' && callee.name === 'require' && node.arguments[0]?.type === 'Literal') {
          checkSource(node, node.arguments[0].value);
        }
        const isFetch = (callee.type === 'Identifier' && callee.name === 'fetch')
          || (callee.type === 'MemberExpression' && !callee.computed && callee.property.name === 'fetch'
            && callee.object.type === 'Identifier' && ['window', 'globalThis', 'self'].includes(callee.object.name));
        if (isFetch && builtFromBase(node.arguments[0])) context.report({ node, messageId: 'fetch' });
      },
      MemberExpression(node) {
        const obj = node.object;
        if (obj.type !== 'MemberExpression' || obj.computed || obj.property.name !== 'env') return;
        if (obj.object.type !== 'Identifier' || obj.object.name !== 'process') return;
        const name = node.computed ? (node.property.type === 'Literal' ? node.property.value : null) : node.property.name;
        if (typeof name === 'string' && isApiUrlSetting(name)) context.report({ node, messageId: 'env', data: { name } });
      },
    };
  },
};

const rules = {
  'one-api-client': oneApiClient,
  'no-raw-colour': guardRule(
    'no-raw-colour',
    'No raw hex colours outside src/styles/ (story 1.1)',
    stringScanner(HEX_RE, (t) => `Raw colour ${t}`, 'use a token from src/styles/tokens.css'),
  ),
  'no-important': guardRule(
    'no-important',
    'No !important outside src/styles/ (story 1.1)',
    stringScanner(IMPORTANT_RE, () => '!important', 'raise specificity or fix the cascade instead'),
  ),
  'no-injected-style': guardRule(
    'no-injected-style',
    'No <style dangerouslySetInnerHTML> outside src/styles/ (story 1.1)',
    (found) => ({
      JSXOpeningElement(node) {
        if (node.name.type !== 'JSXIdentifier' || node.name.name !== 'style') return;
        if (!node.attributes.some((a) => a.type === 'JSXAttribute' && a.name.name === 'dangerouslySetInnerHTML')) return;
        found.push({ loc: node.loc, what: '<style dangerouslySetInnerHTML>', why: 'use a CSS module or Tailwind with the token utilities' });
      },
    }),
  ),
};

export default { meta: { name: 'eslint-plugin-koott' }, rules };
