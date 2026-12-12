/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { createRef } from 'react';
import { render } from '@testing-library/react';
import { TICKS, VoiceRing } from '..';

// Story 3.1: the voice ring as a shared part.
beforeAll(() => {
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});

const props = (over = {}) => ({ getProgress: () => 0, readVoice: () => null, portraitRef: createRef(), ...over });

test(`draws ${TICKS} ticks, hidden from assistive tech, with the page's class`, () => {
  const { container } = render(<VoiceRing playing={false} className="extra" {...props()} />);
  const svg = container.querySelector('svg');
  expect(svg).toHaveAttribute('aria-hidden', 'true');
  expect(svg).toHaveClass('wave', 'extra');
  expect(svg).not.toHaveClass('isPlaying');
  expect(svg.querySelectorAll('line')).toHaveLength(TICKS);
});

test('shows while playing, and swells the portrait on the next frame', async () => {
  const portraitRef = createRef();
  const frames = [];
  jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { frames.push(cb); return frames.length; });
  jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  const { container } = render(
    <>
      <span ref={portraitRef} />
      <VoiceRing playing {...props({ portraitRef, getProgress: () => 0.5, readVoice: () => ({ level: 0.8, bands: Array(TICKS).fill(0.5) }) })} />
    </>,
  );
  expect(container.querySelector('svg')).toHaveClass('isPlaying');
  frames.shift()(performance.now() + 16);
  expect(portraitRef.current.style.transform).toMatch(/^scale\(1\.0\d+\)$/);
  // The played half of the ring turns darker.
  const played = [...container.querySelectorAll('line')].filter((l) => l.getAttribute('class').includes('isPlayed'));
  expect(played).toHaveLength(TICKS / 2);
  jest.restoreAllMocks();
});
