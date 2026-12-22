/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import FoldText, { pieceState } from '@/components/primitives/FoldText';

// D11.2: React Bits' FoldText, adapted (phrases loop, blur in, dim and blur out).

let reduce = false;
beforeEach(() => {
  reduce = false;
  window.matchMedia = (q) => ({ matches: q.includes('reduce') ? reduce : false, media: q, addEventListener() {}, removeEventListener() {} });
});
afterEach(() => { jest.useRealTimers(); });

const PHRASES = ['Stress less', 'Sleep better'];

describe('pieceState', () => {
  const opts = { blurIn: 6, blurOut: 4, dimTo: 0.3 };
  test('arriving: folded, clear of blur only once open', () => {
    expect(pieceState(0, 0, opts)).toEqual({ progress: 0, opacity: 0, blur: 6 });
    expect(pieceState(0.5, 0, opts).blur).toBeCloseTo(3);
    expect(pieceState(1, 0, opts)).toEqual({ progress: 1, opacity: 1, blur: 0 });
  });
  test('leaving: blurs, dims and folds away together, the fold only a moment later', () => {
    expect(pieceState(1, 0.03, opts).progress).toBe(1); // the fold's short lag
    const early = pieceState(1, 0.2, opts);
    expect(early.progress).toBeLessThan(1); // already folding while it blurs
    expect(early.opacity).toBeLessThan(1);
    expect(early.blur).toBeGreaterThan(0);
    const dimmed = pieceState(1, 0.45, opts);
    expect(dimmed.opacity).toBeLessThanOrEqual(0.3 + 1e-9);
    expect(dimmed.blur).toBeCloseTo(4);
    expect(pieceState(1, 1, opts).opacity).toBe(0);
    expect(pieceState(1, 1, opts).progress).toBe(0);
  });
});

describe('FoldText', () => {
  test('the server draws the first phrase as plain text, read once', () => {
    const html = renderToString(<FoldText phrases={PHRASES} visualProps={{ 'data-x': 'on' }} />);
    expect(html).toContain('Stress less');
    expect(html).not.toContain('data-fold-piece');
    expect(html).not.toContain('Sleep better');
  });

  test('paused: holds the first phrase as plain text', () => {
    jest.useFakeTimers();
    const { container } = render(<FoldText phrases={PHRASES} paused hold={0.1} visualProps={{ 'data-x': 'on' }} />);
    act(() => { jest.advanceTimersByTime(5000); });
    expect(container.querySelector('[data-x]').textContent).toBe('Stress less');
    expect(container.querySelectorAll('[data-fold-piece]')).toHaveLength(0);
    // Read once, as text; the drawn copy is hidden.
    expect(container.querySelector('[aria-hidden="true"]')).toHaveAttribute('data-x', 'on');
  });

  test('reduced motion: no rotation (H1b), the first phrase stays as plain text', () => {
    jest.useFakeTimers();
    reduce = true;
    const onPhrase = jest.fn();
    const { container } = render(<FoldText phrases={PHRASES} hold={1} duration={0.5} stagger={0} onPhrase={onPhrase} visualProps={{ 'data-x': 'on' }} />);
    for (let s = 0; s < 30; s += 1) {
      act(() => { jest.advanceTimersByTime(1000); });
      expect(container.querySelector('[data-x]').textContent).toBe('Stress less');
      expect(container.querySelectorAll('[data-fold-piece]')).toHaveLength(0);
    }
    expect(onPhrase.mock.calls).toEqual([[0]]);
  });

  test('sets --fold-chars for fitting the phrase to its cell', () => {
    const { container } = render(<FoldText phrases={PHRASES} paused />);
    expect(container.firstChild.style.getPropertyValue('--fold-chars')).toBe('11');
  });
});
