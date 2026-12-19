/** @jest-environment jsdom */
import { easeInOutCubic, scrollToY, setLenis } from '../smoothScroll';

// D9.2: "Consult a therapist" is one Lenis tween with its own duration and easing.
afterEach(() => setLenis(null));

test('easeInOutCubic runs 0 → 1, symmetric, never overshooting', () => {
  expect(easeInOutCubic(0)).toBe(0);
  expect(easeInOutCubic(1)).toBe(1);
  expect(easeInOutCubic(0.5)).toBeCloseTo(0.5);
  let prev = 0;
  for (let t = 0.01; t <= 1; t += 0.01) {
    const v = easeInOutCubic(t);
    expect(v).toBeGreaterThanOrEqual(prev);
    expect(v).toBeLessThanOrEqual(1);
    prev = v;
  }
});

test('scrollToY passes duration and easing to Lenis; immediate is 0 s', () => {
  const lenis = { scrollTo: jest.fn() };
  setLenis(lenis);
  scrollToY(764.4, { duration: 1.1, easing: easeInOutCubic });
  expect(lenis.scrollTo).toHaveBeenLastCalledWith(764, { immediate: false, duration: 1.1, easing: easeInOutCubic });
  scrollToY(10, { immediate: true });
  expect(lenis.scrollTo).toHaveBeenLastCalledWith(10, { immediate: true, duration: 0 });
  scrollToY(10);
  expect(lenis.scrollTo).toHaveBeenLastCalledWith(10, { immediate: false, duration: 0.9 });
});
