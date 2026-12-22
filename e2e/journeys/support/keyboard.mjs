// The on-screen keyboard, which Chromium on a computer does not have. It stands in for
// what the page sees on a phone:
//
//   android  the page itself gets shorter (interactive-widget=resizes-content)
//   ios      the page keeps its height and window.visualViewport gets shorter
//
//   const kb = await onScreenKeyboard(page, 'ios'); // before page.goto
//   await kb.up(336); await kb.down();
//
// What only a phone can show: the browser's own scrolling when a field gets focus, the
// keyboard's animation, and the bar above it.

/** A number with no account: the mock answers its code with "A little about you". */
export const NEW_PHONE = '9000000001';

export async function onScreenKeyboard(page, os) {
  if (os === 'android') {
    const full = page.viewportSize();
    return {
      up: (height) => page.setViewportSize({ width: full.width, height: full.height - height }),
      down: () => page.setViewportSize(full),
    };
  }
  await page.addInitScript(() => {
    const vv = window.visualViewport;
    let covered = 0;
    Object.defineProperty(vv, 'height', { configurable: true, get: () => window.innerHeight - covered });
    window.__keyboard = (height) => { covered = height; vv.dispatchEvent(new Event('resize')); };
  });
  return {
    up: (height) => page.evaluate((h) => window.__keyboard(h), height),
    down: () => page.evaluate(() => window.__keyboard(0)),
  };
}
