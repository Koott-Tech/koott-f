/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { Logo, LOGO_SRC, logoGeometry } from '../Logo';

describe('Logo', () => {
  it('draws the clover and the dark wordmark at Figma menu size, named Koott', () => {
    render(<Logo />);
    const logo = screen.getByRole('img', { name: 'Koott' });
    const [mark, word] = logo.querySelectorAll('img');
    expect(mark).toHaveAttribute('src', LOGO_SRC.mark);
    expect(word).toHaveAttribute('src', LOGO_SRC.wordmark);
    expect(mark.style.width).toBe('23.35px');
    expect(word.style.width).toBe('55.17px');
    expect(word.style.height).toBe('16.06px');
    expect(logo.style.gap).toBe('6.189px');
  });

  it('light swaps in the white wordmark; mark draws the clover alone', () => {
    const { container, rerender } = render(<Logo variant="light" size="footer" label="" />);
    expect(container.querySelector('[data-logo="light"]')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelectorAll('img')[1]).toHaveAttribute('src', LOGO_SRC.wordmarkLight);
    rerender(<Logo variant="mark" size={28} />);
    const imgs = screen.getByRole('img', { name: 'Koott' }).querySelectorAll('img');
    expect(imgs).toHaveLength(1);
    expect(imgs[0].style.width).toBe('28px');
  });

  it("footer draws Figma's 18 Dec footer logo: the clover and the cream wordmark", () => {
    const { container } = render(<Logo variant="footer" label="" />);
    const logo = container.querySelector('[data-logo="footer"]');
    expect(logo).toHaveAttribute('aria-hidden', 'true');
    const [mark, word] = logo.querySelectorAll('img');
    expect(mark).toHaveAttribute('src', LOGO_SRC.mark);
    expect(word).toHaveAttribute('src', LOGO_SRC.footer);
    expect(mark.style.width).toBe('33.26px');
    expect(word.style.width).toBe('78.58px'); // Figma 78.585
    expect(word.style.height).toBe('22.88px');
    expect(logo.style.gap).toBe('8.816px');
  });

  it('sizes follow Figma per place, and a number scales the whole logo', () => {
    expect(logoGeometry('bar')).toEqual({ mark: 25.7, wordW: 60.73, wordH: 17.68, gap: 6.813 });
    expect(logoGeometry('hero')).toMatchObject({ mark: 31.58, wordW: 55.17 });
    expect(logoGeometry(46.692).wordW).toBeCloseTo(110.34, 1);
    expect(logoGeometry('nope')).toEqual(logoGeometry('menu'));
  });
});
