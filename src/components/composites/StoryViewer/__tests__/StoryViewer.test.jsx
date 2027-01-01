/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { StoryViewer, embedOf, kindOf } from '..';

// Story 3.2: the profile's story and video viewer as a shared composite
// (Figma 10945:12194 and 8012:21196).

const CLIPS = [
  { title: 'A short hello', url: '/demo/story-1.mp4', poster: '/demo/story-1.webp' },
  { title: 'What a first session is like', url: '/demo/story-2.mp4' },
  { title: 'When to reach out', url: '/demo/story-1.mp4' },
];

beforeAll(() => {
  // jsdom has no media playback.
  window.HTMLMediaElement.prototype.play = jest.fn(() => Promise.resolve());
  window.HTMLMediaElement.prototype.pause = jest.fn();
});

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

describe('StoryViewer', () => {
  it('draws the way back on the left, one segment per story, mute on the right, the person and Book a session', () => {
    const onBook = jest.fn();
    render(<StoryViewer items={CLIPS} name="Meera Nair" photo="/avatars/maria-lubin.webp" verified onBook={onBook} onClose={() => {}} />);
    const dialog = screen.getByRole('dialog', { name: 'Meera Nair — story' });
    expect(dialog).toHaveAttribute('data-story-viewer', 'story');
    expect(dialog.querySelectorAll('em')).toHaveLength(3);
    // S1: one ✕, first in the header; no Back; mute last.
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Close' })).toHaveLength(1);
    const head = screen.getByRole('button', { name: 'Close' }).parentElement;
    expect([...head.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'))).toEqual(['Close', 'Unmute']);
    expect(screen.getByText('Meera Nair')).toBeInTheDocument();
    expect(screen.queryByText('A short hello')).toBeNull(); // the name alone (Figma 10945:12194)
    fireEvent.click(screen.getByRole('button', { name: 'Book a session' }));
    expect(onBook).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Swipe up for the next video')).toBeNull();
  });

  // D2.2 (Figma 10280:28326): the photo sits inside its own ring, not on a bordered img.
  it('wraps the photo in the ring', () => {
    const { container } = render(<StoryViewer items={CLIPS} name="Meera Nair" photo="/avatars/maria-lubin.webp" onBook={() => {}} onClose={() => {}} />);
    const ring = container.querySelector('.avatarRing');
    expect(ring).not.toBeNull();
    expect(ring.querySelector('img.avatar')).toHaveAttribute('src', '/avatars/maria-lubin.webp');
  });

  it('✕ and Escape each close it, after the exit', () => {
    for (const how of ['Close', 'Escape']) {
      const onClose = jest.fn();
      const { unmount } = render(<StoryViewer items={CLIPS} name="Meera Nair" onClose={onClose} />);
      if (how === 'Escape') fireEvent.keyDown(window, { key: 'Escape' });
      else fireEvent.click(screen.getByRole('button', { name: how }));
      expect(onClose).not.toHaveBeenCalled();
      act(() => { jest.advanceTimersByTime(400); });
      expect(onClose).toHaveBeenCalledTimes(1);
      unmount();
    }
  });

  it('reports each story the visitor reaches, from the one it opened on', () => {
    const onSeen = jest.fn();
    render(<StoryViewer items={CLIPS} start={1} name="Meera Nair" onSeen={onSeen} />);
    expect(onSeen).toHaveBeenLastCalledWith(1);
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(onSeen).toHaveBeenLastCalledWith(2);
  });

  it('video mode: no segments, a play button and scrubber, and the swipe hint; no Book without onBook', () => {
    const onSeen = jest.fn();
    render(<StoryViewer items={CLIPS} mode="video" name="Meera Nair" onSeen={onSeen} />);
    expect(screen.getByRole('dialog', { name: 'Meera Nair — video' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Close' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Seek' })).toBeInTheDocument();
    expect(screen.getByText('Swipe up for the next video')).toBeInTheDocument();
    // The 1 Jan frame draws no title; a screen reader still hears it, on the video.
    expect(screen.queryByText('A short hello')).toBeNull();
    expect(screen.getByLabelText('A short hello')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Book a session' })).toBeNull();
    expect(onSeen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });

  it('draws nothing with no clips', () => {
    const { container } = render(<StoryViewer items={[]} name="Meera Nair" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('tells a file, an embed and a plain link apart', () => {
    expect(kindOf('/demo/story-1.mp4')).toBe('file');
    expect(kindOf('https://youtu.be/abcdefgh')).toBe('embed');
    expect(embedOf('https://www.youtube.com/watch?v=abcdefgh')).toContain('youtube-nocookie.com/embed/abcdefgh');
    expect(embedOf('https://vimeo.com/12345')).toContain('player.vimeo.com/video/12345');
    expect(kindOf('https://example.com/page')).toBe('link');
    expect(kindOf('')).toBe('none');
  });
});
