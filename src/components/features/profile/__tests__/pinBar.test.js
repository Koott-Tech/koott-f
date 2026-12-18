/** @jest-environment jsdom */
import { applyPinned } from '../pinBar';

describe('applyPinned (D7b, MO2 gap 12)', () => {
  const make = () => {
    const bar = document.createElement('div');
    const pill = document.createElement('button');
    pill.setAttribute('aria-hidden', 'true');
    pill.tabIndex = -1;
    bar.appendChild(pill);
    return { bar, pill };
  };

  it('marks the bar pinned and makes the pill reachable', () => {
    const { bar, pill } = make();
    applyPinned(bar, pill, true);
    expect(bar.hasAttribute('data-pinned')).toBe(true);
    expect(pill.hasAttribute('aria-hidden')).toBe(false);
    expect(pill.tabIndex).toBe(0);
  });

  it('unpins: hides the pill from assistive tech and the tab order', () => {
    const { bar, pill } = make();
    applyPinned(bar, pill, true);
    applyPinned(bar, pill, false);
    expect(bar.hasAttribute('data-pinned')).toBe(false);
    expect(pill.getAttribute('aria-hidden')).toBe('true');
    expect(pill.tabIndex).toBe(-1);
  });

  it('is safe without nodes', () => {
    expect(() => applyPinned(null, null, true)).not.toThrow();
  });
});
