/**
 * A completed session's `report`: one text in parts (story 5.2). First the message to other
 * therapists, without a heading, then each part for Koott's team under its own heading. Both
 * completion forms write it and the staff screens read it; a client sees none of it. koott-b joins a new report with the stored one part by part, by
 * the same headings, so their wording lives here and nowhere else.
 */

const HEADINGS = {
  message_to_operations: '--- Message to Operations ---',
  client_opening_statement: '--- Client Opening Statement ---',
  attachments: '--- Operation Attachments ---',
};

/**
 * Where the team's part starts: a heading exactly as the forms write it, anywhere, or in
 * another spelling on a line of its own (older reports were typed by hand). The pattern is
 * agreed with koott-b, which joins by the same one: change it in both or not at all.
 */
const EXACT = '--- (?:Message to Operations|Client Opening Statement|Operation Attachments) ---';
// One hyphen alone is a list item, not a heading. A phone makes "\u2014-" of three typed hyphens,
// and pasted text brings hyphens, minus signs and spaces of its own.
const DASH = '(?:[-\\u2010-\\u2015\\u2212]{2,}|[\\u2012-\\u2015\\u2212])', SP = '[ \\t\\u00a0\\u1680\\u2000-\\u200d\\u202f\\u205f\\u2060\\u3000\\ufeff]';
const LOOSE = `^${SP}*${DASH}${SP}*(?:message${SP}+to${SP}+operations?|client${SP}+opening${SP}+statement|operations?${SP}+attachments?)${SP}*(?::${SP}*)?${DASH}${SP}*$`;
const TEAM_PART = new RegExp(`${EXACT}|${LOOSE}`, 'gim');

const partOf = (heading) => (/attach/i.test(heading) ? 'attachments' : /opening/i.test(heading) ? 'client_opening_statement' : 'message_to_operations');

/** The report without the team's parts: the message to other therapists. */
function beforeTheTeam(report) {
  const text = String(report ?? '');
  const [first] = text.matchAll(TEAM_PART);
  return (first ? text.slice(0, first.index) : text).trim();
}

/** "- [plan.pdf]: /files/plan.pdf". The look ahead keeps a long line fast; koott-b reads the same lines, change both. */
function readAttachments(text) {
  return text.split('\n').map((line) => line.match(/^\s*-\s*\[(?=.*$)(.*?)\]:\s*(\S.*)$/)).filter(Boolean)
    .map(([, filename, url]) => ({ filename, url: url.trim() }));
}

/** report → { message_to_therapists, message_to_operations, client_opening_statement, attachments: [{ filename, url }] } */
export function readReport(report) {
  const text = String(report ?? '');
  const found = { message_to_operations: [], client_opening_statement: [], attachments: [] };
  const headings = [...text.matchAll(TEAM_PART)];
  headings.forEach((heading, i) => {
    found[partOf(heading[0])].push(text.slice(heading.index + heading[0].length, headings[i + 1]?.index).trim());
  });
  // A heading that stands twice: both texts, so that none is replaced without being seen.
  const parts = Object.fromEntries(Object.entries(found).map(([part, texts]) => [part, texts.filter(Boolean).join('\n\n')]));
  // Old session notes put "--- Report ---" before the message.
  const message = beforeTheTeam(text).replace(/^---\s*Report\s*---/, '').trim();
  return { message_to_therapists: message, ...parts, attachments: readAttachments(parts.attachments) };
}

/** The parts of readReport → the report to send; '' when all are empty. A part's own text is left as it is. */
export function buildReport({ message_to_therapists, attachments, ...parts }) {
  const files = (attachments || []).map((file) => `- [${file.filename}]: ${file.url}`).join('\n');
  return [
    message_to_therapists,
    ...Object.entries(HEADINGS).map(([part, heading]) => {
      const text = part === 'attachments' ? files : parts[part];
      return text && `${heading}\n${text}`;
    }),
  ].filter(Boolean).join('\n\n');
}
