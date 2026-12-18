/** @jest-environment jsdom */
import { readPageLocked, watchPageLock } from '../smoothScroll';

describe('watchPageLock (D7b, MO2 gap 20)', () => {
  afterEach(() => {
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
  });

  it('reads the lock once, then follows <html>/<body> changes without re-reading per call', async () => {
    const lock = watchPageLock();
    expect(lock.locked()).toBe(false);
    document.body.style.overflow = 'hidden';
    await Promise.resolve(); // MutationObserver records are delivered as a microtask
    expect(lock.locked()).toBe(true);
    document.body.style.overflow = '';
    document.documentElement.style.overflow = 'hidden';
    await Promise.resolve();
    expect(lock.locked()).toBe(true);
    lock.stop();
    document.documentElement.style.overflow = '';
    await Promise.resolve();
    expect(lock.locked()).toBe(true); // stopped: no longer follows
  });

  it('readPageLocked sees a lock on either element', () => {
    expect(readPageLocked()).toBe(false);
    document.documentElement.style.overflow = 'hidden';
    expect(readPageLocked()).toBe(true);
  });
});
