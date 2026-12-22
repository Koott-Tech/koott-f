/** @jest-environment jsdom */
import { act, render } from '@testing-library/react';
import {
  KB_INSET_VAR,
  KB_FILL_ATTR,
  KB_OPEN_ATTR,
  KB_UP_ATTR,
  VV_TOP_VAR,
  keyboardInset,
  keyboardUp,
  opensKeyboard,
  revealDelta,
  useKeyboardInset,
  viewportTop,
  watchKeyboard,
} from '@/lib/useKeyboardInset';

// D4.1 (B1): the part of the page under the on-screen keyboard.

describe('keyboardInset', () => {
  it('innerHeight − visual height − offsetTop', () => {
    // iPhone: 844 tall, keyboard 336, the visual viewport not scrolled.
    expect(keyboardInset({ innerHeight: 844, height: 508, offsetTop: 0 })).toBe(336);
    // iOS scrolled the visual viewport down 120 to show the field.
    expect(keyboardInset({ innerHeight: 844, height: 508, offsetTop: 120 })).toBe(216);
  });

  it('is 0 with no keyboard, and on Android where the page itself resizes', () => {
    expect(keyboardInset({ innerHeight: 844, height: 844, offsetTop: 0 })).toBe(0);
    expect(keyboardInset({ innerHeight: 508, height: 508, offsetTop: 0 })).toBe(0);
  });

  it('never goes below 0, and rounds', () => {
    expect(keyboardInset({ innerHeight: 800, height: 790, offsetTop: 40 })).toBe(0);
    expect(keyboardInset({ innerHeight: 844, height: 507.6, offsetTop: 0.2 })).toBe(336);
  });

  it('is 0 while pinch-zoomed or with no sizes', () => {
    expect(keyboardInset({ innerHeight: 844, height: 300, offsetTop: 0, scale: 2 })).toBe(0);
    expect(keyboardInset({ innerHeight: 0, height: 0 })).toBe(0);
    expect(keyboardInset({})).toBe(0);
  });
});

describe('keyboardUp', () => {
  it('iOS: the visual viewport is much shorter than the page, however far it has scrolled', () => {
    expect(keyboardUp({ innerHeight: 844, height: 508 })).toBe(true);
    expect(keyboardUp({ innerHeight: 844, height: 844 })).toBe(false);
    expect(keyboardUp({ innerHeight: 844, height: 790 })).toBe(false); // a browser bar
  });
  it('Android: the page is much shorter than it was, with a field in focus', () => {
    const page = { innerHeight: 508, height: 508, tallest: 844 };
    expect(keyboardUp({ ...page, fieldFocused: true })).toBe(true);
    expect(keyboardUp({ ...page, fieldFocused: false })).toBe(false);
    expect(keyboardUp({ ...page, tallest: 564, fieldFocused: true })).toBe(false); // a browser bar
  });
  it('not while pinch-zoomed or with no sizes', () => {
    expect(keyboardUp({ innerHeight: 844, height: 300, scale: 2 })).toBe(false);
    expect(keyboardUp({})).toBe(false);
  });
});

describe('viewportTop', () => {
  it('the visual viewport offset, 0 or more, 0 when zoomed', () => {
    expect(viewportTop({ offsetTop: 120.4 })).toBe(120);
    expect(viewportTop({ offsetTop: -3 })).toBe(0);
    expect(viewportTop({ offsetTop: 50, scale: 1.5 })).toBe(0);
  });
});

describe('revealDelta', () => {
  const room = { visibleTop: 0, visibleBottom: 400, margin: 16 };
  it('0 when the field is already in sight', () => {
    expect(revealDelta({ top: 100, bottom: 160 }, room)).toBe(0);
  });
  it('scrolls down when the field is under the keyboard or bar', () => {
    expect(revealDelta({ top: 500, bottom: 560 }, room)).toBe(176); // 560 − (400 − 16)
  });
  it('scrolls up when the field is above the top', () => {
    expect(revealDelta({ top: -50, bottom: 10 }, room)).toBe(-66);
  });
  it('lines a box taller than the room up at its top', () => {
    expect(revealDelta({ top: 300, bottom: 800 }, room)).toBe(284);
  });
  it('counts a scrolled visual viewport', () => {
    expect(revealDelta({ top: 150, bottom: 200 }, { visibleTop: 120, visibleBottom: 520 })).toBe(0);
    expect(revealDelta({ top: 100, bottom: 150 }, { visibleTop: 120, visibleBottom: 520 })).toBe(-36);
  });
});

describe('opensKeyboard', () => {
  const el = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.firstChild; };
  it('text inputs and textareas, not checkboxes, buttons or read-only fields', () => {
    expect(opensKeyboard(el('<input type="email">'))).toBe(true);
    expect(opensKeyboard(el('<input>'))).toBe(true);
    expect(opensKeyboard(el('<textarea></textarea>'))).toBe(true);
    expect(opensKeyboard(el('<input type="checkbox">'))).toBe(false);
    expect(opensKeyboard(el('<input readonly>'))).toBe(false);
    expect(opensKeyboard(el('<button></button>'))).toBe(false);
    expect(opensKeyboard(null)).toBe(false);
  });
});

/* A fake visualViewport whose events we fire by hand; rAF runs at once. */
function fakeViewport(start) {
  const listeners = {};
  const v = {
    ...start,
    scale: 1,
    addEventListener: jest.fn((type, fn) => { (listeners[type] ||= new Set()).add(fn); }),
    removeEventListener: jest.fn((type, fn) => { listeners[type]?.delete(fn); }),
    fire(type) { listeners[type]?.forEach((fn) => fn()); },
    count: () => Object.values(listeners).reduce((n, s) => n + s.size, 0),
  };
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: v });
  return v;
}

describe('watchKeyboard / useKeyboardInset', () => {
  const root = document.documentElement;
  beforeEach(() => {
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation((fn) => { fn(); return 0; });
    jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  });
  afterEach(() => {
    jest.restoreAllMocks();
    delete window.visualViewport;
  });

  it('writes the inset on <html> as the keyboard comes and goes, and cleans up', () => {
    const v = fakeViewport({ height: 844, offsetTop: 0 });
    const stop = watchKeyboard();
    expect(root.style.getPropertyValue(KB_INSET_VAR)).toBe('0px');
    expect(root.hasAttribute(KB_OPEN_ATTR)).toBe(false);

    v.height = 508; v.offsetTop = 100;
    v.fire('resize');
    expect(root.style.getPropertyValue(KB_INSET_VAR)).toBe('236px');
    expect(root.style.getPropertyValue(VV_TOP_VAR)).toBe('100px');
    expect(root.hasAttribute(KB_OPEN_ATTR)).toBe(true);

    v.offsetTop = 0;
    v.fire('scroll');
    expect(root.style.getPropertyValue(KB_INSET_VAR)).toBe('336px');

    stop();
    expect(v.count()).toBe(0);
    expect(root.style.getPropertyValue(KB_INSET_VAR)).toBe('');
    expect(root.hasAttribute(KB_OPEN_ATTR)).toBe(false);
  });

  it('Android: says the keyboard is up while the page is shrunk under a focused field', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    const input = document.body.appendChild(document.createElement('input'));
    const v = fakeViewport({ height: 844, offsetTop: 0 });
    const stop = watchKeyboard();
    const resize = (h) => { window.innerHeight = h; v.height = h; v.fire('resize'); };
    input.focus();
    expect(root.hasAttribute(KB_UP_ATTR)).toBe(false); // focus alone is not the keyboard
    resize(508);
    expect(root.hasAttribute(KB_UP_ATTR)).toBe(true);
    expect(root.hasAttribute(KB_OPEN_ATTR)).toBe(false); // nothing is covered: the inset stays 0
    resize(844);
    expect(root.hasAttribute(KB_UP_ATTR)).toBe(false);
    // Turned round: a new width starts from its own height.
    window.innerWidth = 844;
    resize(390);
    expect(root.hasAttribute(KB_UP_ATTR)).toBe(false);
    window.innerWidth = 390;
    resize(844); resize(508);
    stop();
    expect(root.hasAttribute(KB_UP_ATTR)).toBe(false);
    input.remove();
  });

  it('scrolls a filling sheet so the focused field is in sight as the keyboard comes', () => {
    const body = document.body.appendChild(document.createElement('div'));
    body.setAttribute(KB_FILL_ATTR, '');
    body.innerHTML = '<input>';
    const input = body.firstChild;
    body.getBoundingClientRect = () => ({ top: 60, bottom: 400 });
    input.getBoundingClientRect = () => ({ top: 500, bottom: 556 });
    const v = fakeViewport({ height: 844, offsetTop: 0 });
    const stop = watchKeyboard();
    input.focus();
    v.height = 508; v.fire('resize');
    expect(body.scrollTop).toBe(156); // 556 − 400
    v.offsetTop = 20; v.fire('scroll'); // the visitor scrolls: left alone
    expect(body.scrollTop).toBe(156);
    stop();
    body.remove();
  });

  it('one listener for every user; the last to leave removes it', () => {
    const v = fakeViewport({ height: 844, offsetTop: 0 });
    const a = watchKeyboard();
    const b = watchKeyboard({ revealFocused: true });
    expect(v.addEventListener).toHaveBeenCalledTimes(2); // resize + scroll, once
    a();
    a(); // a second stop is ignored
    expect(v.count()).toBe(2);
    b();
    expect(v.count()).toBe(0);
  });

  it('throttles to one measure per frame', () => {
    window.requestAnimationFrame.mockImplementation(() => 7); // the frame never runs
    const v = fakeViewport({ height: 844, offsetTop: 0 });
    const stop = watchKeyboard();
    window.requestAnimationFrame.mockClear();
    v.fire('resize'); v.fire('scroll'); v.fire('resize');
    expect(window.requestAnimationFrame).toHaveBeenCalledTimes(1);
    stop();
    expect(window.cancelAnimationFrame).toHaveBeenCalledWith(7);
  });

  it('the hook follows `enabled` and unmount', () => {
    const v = fakeViewport({ height: 844, offsetTop: 0 });
    function Probe({ on }) { useKeyboardInset({ enabled: on }); return null; }
    const { rerender, unmount } = render(<Probe on={false} />);
    expect(v.count()).toBe(0);
    rerender(<Probe on />);
    expect(v.count()).toBe(2);
    unmount();
    expect(v.count()).toBe(0);
  });

  it('does nothing without visualViewport', () => {
    delete window.visualViewport;
    const stop = watchKeyboard();
    expect(root.style.getPropertyValue(KB_INSET_VAR)).toBe('');
    act(() => stop());
  });
});
