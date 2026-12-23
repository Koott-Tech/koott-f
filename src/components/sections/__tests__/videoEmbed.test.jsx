/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import VideosShowcase from '@/components/features/ads/VideosShowcase';
import { VideoEmbed } from '../VideoEmbed';
import { VideoStories } from '../VideoStories';

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }));

// Story 6.2: YouTube hears from a visitor's browser only once they play a video.
const AT_YOUTUBE = /^(https?:)?\/\/([\w-]+\.)*(youtube|youtube-nocookie|ytimg)\.com/;
/** Every address the drawn page asks for by itself. */
const asked = (box) => [...box.querySelectorAll('[src], [srcset], [poster]')]
  .flatMap((el) => [el.getAttribute('src'), el.getAttribute('poster'), ...(el.getAttribute('srcset') || '').split(',')])
  .map((s) => (s || '').trim()).filter(Boolean);
const decoded = (box) => asked(box).map(decodeURIComponent);

describe('VideoEmbed, a YouTube link', () => {
  const draw = () => render(<VideoEmbed url="https://youtu.be/abcDEF12345" title="What a session looks like" />);

  it('shows the video\'s own still from this site and asks YouTube for nothing', () => {
    const { container } = draw();
    expect(container.querySelector('iframe')).toBeNull();
    expect(asked(container).filter((s) => AT_YOUTUBE.test(s))).toEqual([]);
    expect(decoded(container).some((s) => s.startsWith('/_next/image?url=https://i.ytimg.com/vi/abcDEF12345/maxresdefault.jpg'))).toBe(true);
    expect(screen.getByText('What a session looks like')).toBeInTheDocument();
  });

  it('falls back to the still every video has', () => {
    const { container } = draw();
    fireEvent.error(container.querySelector('button img'));
    expect(decoded(container).some((s) => s.includes('/vi/abcDEF12345/hqdefault.jpg'))).toBe(true);
  });

  it.each([
    ['a tap', () => userEvent.click(screen.getByRole('button', { name: 'Play video: What a session looks like' }))],
    ['Enter', async () => { await userEvent.tab(); await userEvent.keyboard('{Enter}'); }],
    ['Space', async () => { await userEvent.tab(); await userEvent.keyboard(' '); }],
  ])('%s puts the player there, starting, with the focus', async (_, play) => {
    draw();
    await play();
    const player = screen.getByTitle('What a session looks like');
    expect(player).toHaveFocus();
    expect(player.getAttribute('src')).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/abcDEF12345\?rel=0&modestbranding=1&playsinline=1&autoplay=1&enablejsapi=1&origin=http/);
    expect(player.getAttribute('allow')).toMatch(/^autoplay;/);
    expect(screen.queryByRole('button')).toBeNull();
    // A phone may ignore autoplay=1: once loaded, the player is told to play.
    const say = jest.spyOn(player.contentWindow, 'postMessage').mockImplementation(() => {});
    fireEvent.load(player);
    expect(say).toHaveBeenCalledWith(expect.stringContaining('playVideo'), 'https://www.youtube-nocookie.com');
  });

  it('the server\'s HTML still names the player and its title, where a browser with scripts does not load it', () => {
    const html = renderToString(<VideoEmbed url="https://youtu.be/abcDEF12345" title="What a session looks like" />);
    expect(html.match(/<iframe/g)).toHaveLength(1);
    const kept = html.match(/<noscript>(.*?)<\/noscript>/)[1];
    expect(kept).toContain('title="What a session looks like"');
    expect(kept).toContain('src="https://www.youtube-nocookie.com/embed/abcDEF12345?rel=0&amp;modestbranding=1&amp;playsinline=1"');
  });
});

const STILL = 'https://img.youtube.com/vi/abcDEF12345/hqdefault.jpg';
const OURS = '/_next/image?url=https://i.ytimg.com/vi/abcDEF12345/hqdefault.jpg&w=1200&q=75';

it('a video file whose still is at YouTube gets it from this site', () => {
  const { container } = render(<VideoEmbed url="/a.mp4" poster={STILL} />);
  expect(decoded(container)).toEqual(['/a.mp4', OURS]);
});

it('/videos: so does a tile, and the viewer it opens', async () => {
  const groups = [{ id: 'a', name: 'Irene C', photo: '/t.webp', clips: [{ title: 'Meet Irene', url: '/v/a.mp4', thumb: STILL }] }];
  render(<VideoStories title="Videos" groups={groups} />);
  await userEvent.click(screen.getByRole('button', { name: 'Watch Meet Irene, Irene C' }));
  expect(asked(document.body).filter((s) => AT_YOUTUBE.test(s))).toEqual([]);
  expect(decoded(document.body).filter((s) => s === OURS)).toHaveLength(2);
});

it('/ads: so do the videos that are not playing', () => {
  const videos = [0, 1, 2, 3, 4].map((n) => ({ url: `https://youtu.be/video${n}aaaaa`, thumbnailUrl: n === 1 ? STILL : '' }));
  const { container } = render(<VideosShowcase cmsData={{ videos }} />);
  const pictures = [...container.querySelectorAll('img')].map((el) => el.getAttribute('src'));
  expect(pictures).toHaveLength(4);
  expect(pictures.filter((s) => AT_YOUTUBE.test(s))).toEqual([]);
});
