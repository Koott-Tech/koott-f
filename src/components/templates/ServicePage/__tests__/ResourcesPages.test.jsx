/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { libraryPageOf, sitemapPageOf, supportKitPageOf, videosPageOf } from '@/lib/resources';
import { ServicePage } from '..';

const push = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

beforeAll(() => {
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  Element.prototype.scrollTo = function scrollTo() {};
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
    HTMLDialogElement.prototype.close = function close() { this.open = false; };
  }
});

const h1s = () => screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent);

// D6.4b: the Resources pages, drawn by the ServicePage template.
describe('Resources pages', () => {
  test('/content-library: one h1, "Home › Content Library", the five tiles as links', () => {
    render(<ServicePage sections={libraryPageOf().sections} />);
    expect(h1s()).toEqual(['Content Library']);
    expect(within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByText('Content Library')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Videos' })).toHaveAttribute('href', '/videos');
    expect(screen.getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/event-list');
  });

  test('/support-kit: the helplines as call links, the self-help link', () => {
    render(<ServicePage sections={supportKitPageOf().sections} />);
    expect(h1s()).toEqual(['Support Kit']);
    expect(screen.getByRole('link', { name: /Tele-MANAS/ })).toHaveAttribute('href', 'tel:14416');
    expect(screen.getByRole('link', { name: /KIRAN/ })).toHaveAttribute('href', 'tel:18005990019');
    expect(screen.getByRole('link', { name: 'Open the self-help guide' })).toHaveAttribute('href', '/selfhelp');
  });

  test('/videos: a tile opens the StoryViewer on that therapist\'s videos', async () => {
    const groups = [{ id: 'a', name: 'Irene C', photo: '/t.webp', bookHref: '/book/irene-c', clips: [{ title: 'Meet Irene', url: '/v/a.mp4', thumb: '/v/a.webp' }] }];
    render(<ServicePage sections={videosPageOf({ groups }).sections} />);
    expect(h1s()).toEqual(['Videos from Our Therapists']);
    await userEvent.click(screen.getByRole('button', { name: 'Watch Meet Irene, Irene C' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test('/videos with no video: the line, YouTube and the therapists', () => {
    render(<ServicePage sections={videosPageOf({ groups: [] }).sections} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Videos are on their way' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Koott on YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/@koott');
  });

  test('/site-map: one h1, a heading per group, the XML link', () => {
    render(<ServicePage sections={sitemapPageOf().sections} />);
    expect(h1s()).toEqual(['Sitemap']);
    expect(screen.getByRole('heading', { level: 2, name: 'Treatment Approaches' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sitemap for search engines (XML)' })).toHaveAttribute('href', '/sitemap.xml');
    expect(screen.getByRole('link', { name: 'All Services' })).toHaveAttribute('href', '/services');
  });
});
