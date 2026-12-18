import { REST_SPEED, marqueeCanSleep, notifyScreen, onScreenChange } from '../marquee';

describe('the concern marquee loop (D7b, MO2 gap 20)', () => {
  const base = { holding: false, now: 1000, wheelUntil: 0, still: true, velocity: 0 };

  it('sleeps once a row that should be still has come to rest', () => {
    expect(marqueeCanSleep(base)).toBe(true);
    expect(marqueeCanSleep({ ...base, velocity: REST_SPEED / 2 })).toBe(true);
  });

  it('keeps running while it drifts, is held, is scrolled or is still slowing', () => {
    expect(marqueeCanSleep({ ...base, still: false })).toBe(false);
    expect(marqueeCanSleep({ ...base, holding: true })).toBe(false);
    expect(marqueeCanSleep({ ...base, wheelUntil: 2000 })).toBe(false);
    expect(marqueeCanSleep({ ...base, velocity: -20 })).toBe(false);
  });

  it("tells a card's listeners when it comes on screen, until they stop", () => {
    const card = {};
    const seen = [];
    const stop = onScreenChange(card, (on) => seen.push(on));
    notifyScreen(card, true);
    notifyScreen({}, true); // another card: not ours
    stop();
    notifyScreen(card, false);
    expect(seen).toEqual([true]);
    expect(onScreenChange(null, () => {})).toEqual(expect.any(Function));
  });
});
