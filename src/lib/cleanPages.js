/**
 * Next's own page and data cache, with one difference: a page is kept without the visitor who made
 * Next draw it (lib/withoutVisitor). Next draws a kept page anew with that visitor's address, query
 * included, and would show it to everyone after them: what they searched for,
 * a health concern, the page they came to sign in for.
 *
 * Every drawing of a kept page that succeeds passes here. Next waits for `set`, and then answers
 * everybody who asked at that moment, the visitor too, from the object it handed over. So cleaning
 * that object cleans the answers and the copy.
 *
 * Known limit: a drawing that failed (status 500, koott-b down and no copy yet) never comes here.
 * Next answers it, `no-store`, to all who asked for that page at the same moment, with the address
 * of the first of them in it. Staff pages and Google's return pages are never drawn again after the
 * build (app/not-found.jsx), so only public pages with data have this.
 */
const { default: FileSystemCache } = require('next/dist/server/lib/incremental-cache/file-system-cache');
const { withoutVisitor } = require('./withoutVisitor');

/** The one page every unknown address gets: it keeps nobody's path either. */
const NOT_FOUND = '/_not-found';

/** One line for the logs, in lib/observability's form. Next runs this file as it stands, outside the build. */
const tell = (level, event, page, reason) => process.stdout.write(`${JSON.stringify({ level, time: new Date().toISOString(), event, page, reason })}\n`);

module.exports = class CleanPages extends FileSystemCache {
  async set(key, value, context) {
    if (value?.kind === 'APP_PAGE') {
      const page = key.slice(key.indexOf('/$/') + 2);
      try {
        // Left in the page: often only a campaign's name that is a word of the page too, so no alarm.
        if (withoutVisitor(value, page === NOT_FOUND ? NOT_FOUND : undefined)) tell('warn', 'kept_page_query_left', page);
      } catch (error) {
        // Next writes the address in a way this does not know (a new version). The page stays up as
        // Next made it, address and all; `npm run kept-pages` goes red on such a version.
        // This line is for the alarms (story 9.3's list): visitors' addresses are being kept.
        tell('error', 'kept_page_not_cleaned', page, error.known ? error.message : 'rows that cannot be read');
      }
    }
    return super.set(key, value, context);
  }
};
