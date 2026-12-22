/**
 * Next's own page and data cache, except that nothing is written to disk (story 1.3). The
 * container image names it as `cacheHandler` in next.config.mjs; no other build uses it.
 *
 * The image runs on a read-only disk, where Next would fail to write each refreshed page over
 * the built one. Kept in memory they last as long as the container, which is as long as its
 * disk would. Next's switch for this (experimental.isrFlushToDisk) also stops it from keeping
 * resized pictures, and those are worth a folder of their own.
 */
const { default: FileSystemCache } = require('next/dist/server/lib/incremental-cache/file-system-cache');

module.exports = class PagesInMemory extends FileSystemCache {
  constructor(options) {
    super({ ...options, flushToDisk: false });
  }
};
