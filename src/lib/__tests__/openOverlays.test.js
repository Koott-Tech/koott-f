import { anyOverlayOpen, holdOverlay, resetOverlays, subscribeOverlays } from '../openOverlays';

// Story 2.1, requirement 6: the store the WhatsApp button reads.

afterEach(() => resetOverlays());

test('open while any hold is kept; releasing twice is harmless', () => {
  const seen = jest.fn();
  const stop = subscribeOverlays(seen);
  expect(anyOverlayOpen()).toBe(false);
  const a = holdOverlay('a');
  const b = holdOverlay('b');
  expect(anyOverlayOpen()).toBe(true);
  a();
  expect(anyOverlayOpen()).toBe(true);
  b();
  b();
  expect(anyOverlayOpen()).toBe(false);
  expect(seen).toHaveBeenCalledTimes(4);
  stop();
  holdOverlay('c');
  expect(seen).toHaveBeenCalledTimes(4);
});
