/**
 * Next's own page and data cache for the container image (story 1.3), with two differences. The
 * image names it as `cacheHandler` in next.config.mjs; no other build uses it.
 *
 * Nothing is written to disk. The image runs on a read-only disk, where Next would fail to write
 * each refreshed page over the built one. Next's switch for this (experimental.isrFlushToDisk)
 * also stops it from keeping resized pictures, and those are worth a folder of their own.
 *
 * A built page that shows koott-b's data is never served. It is as old as the image, and has no
 * therapists or prices at all when koott-b did not answer the build. Next would send it to the
 * first visitor after every start, and again when a page refreshed by age is dropped from memory.
 * Answering that there is no copy makes Next draw the page for that visitor instead. Pages without
 * koott-b's data are served as built.
 */
const { default: FileSystemCache } = require('next/dist/server/lib/incremental-cache/file-system-cache');

/** Next's own tags name a page's address; every other tag names data it read (lib/api/tags). */
const showsData = (entry) => String(entry.value?.headers?.['x-next-cache-tags'] || '')
  .split(',').some((tag) => tag && !tag.startsWith('_N_T_'));

module.exports = class PagesInMemory extends FileSystemCache {
  constructor(options) {
    super({ ...options, flushToDisk: false });
  }

  async get(...args) {
    const entry = await super.get(...args);
    // Older than this process: it came from the image.
    return entry && entry.lastModified < performance.timeOrigin && showsData(entry) ? null : entry;
  }
};
