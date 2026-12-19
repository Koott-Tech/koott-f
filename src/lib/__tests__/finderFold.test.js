import { FOLD_AFTER, FOLD_DOWN, FOLD_START, OPEN_UP, foldStep } from '../finderFold';

// D11.5: the sticky band folds past the pin and opens going back up, without flicker.
const run = (ds, start = FOLD_START) => ds.reduce((acc, d) => {
  const st = foldStep(acc.st, d);
  return { st, seen: [...acc.seen, st.folded] };
}, { st: start, seen: [] });

test('open before it pins and in the first stretch after it', () => {
  expect(run([-200, -10, 0, 20, FOLD_AFTER - 1]).seen.every((f) => !f)).toBe(true);
});

test('folds once well past the pin while going down', () => {
  const { seen } = run([0, 40, FOLD_AFTER, FOLD_AFTER + 40]);
  expect(seen).toEqual([false, false, true, true]);
});

test('a small bounce back up does not open it; a real scroll up does', () => {
  const { st } = run([0, 100, 300]);
  expect(st.folded).toBe(true);
  expect(foldStep(st, 300 - (OPEN_UP - 1)).folded).toBe(true);
  expect(foldStep(st, 300 - OPEN_UP).folded).toBe(false);
});

test('opened by going up, it folds again only after going down a little', () => {
  const opened = run([0, 100, 500, 400]).st;
  expect(opened.folded).toBe(false);
  expect(foldStep(opened, 400 + FOLD_DOWN - 1).folded).toBe(false);
  expect(foldStep(foldStep(opened, 390), 390 + FOLD_DOWN).folded).toBe(true);
});

test('always open once the band lets go of its pin', () => {
  const { st } = run([0, 200, 400]);
  expect(foldStep(st, 0).folded).toBe(false);
  expect(foldStep(st, -50).folded).toBe(false);
});

test('ignores a missing measurement', () => {
  const st = { folded: true, low: 10, high: 10 };
  expect(foldStep(st, NaN)).toBe(st);
  expect(foldStep(undefined, 10)).toEqual({ folded: false, low: 0, high: 10 });
});
