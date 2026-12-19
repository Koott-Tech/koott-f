/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import WhyTrust from '@/components/features/home/WhyTrust';
import ReviewMarquee from '@/components/features/home/ReviewMarquee';
import WhatsAppBand from '@/components/features/home/WhatsAppBand';
import FirstSession from '@/components/features/home/FirstSession';
import HomeCta from '@/components/features/home/HomeCta';
import LatestArticles from '@/components/features/home/LatestArticles';
import { HOME_REVIEWS, mergeReviews, reviewMeta } from '@/components/features/home/reviews';
import { articleArt } from '@/components/features/home/articleArt';

// D11.6: Home's lower sections to the Figma phone frame 10707:11449.

describe('reviews', () => {
  test('Figma’s two drawn reviews are among the written ones; each is short and has a name', () => {
    const quotes = HOME_REVIEWS.map((r) => r.quote);
    expect(quotes).toContain('Saying it in Malayalam made all the difference. I felt understood from the first session.');
    expect(quotes).toContain('Booked at night and talked the same evening. Simple and private.');
    for (const r of HOME_REVIEWS) {
      expect(r.quote.length).toBeLessThanOrEqual(100);
      expect(r.name).toBeTruthy();
    }
  });

  test('mergeReviews: the server’s first, then ours, no quote twice, 5 stars unless rated', () => {
    const server = [
      { id: 's1', quote: '“Booked at night and talked the same evening. Simple and private.”', initials: 'R.', rating: 4, concern: 'Stress', sessions: 1 },
      { id: 's2', quote: '  ', initials: 'X.' },
    ];
    const out = mergeReviews(server);
    expect(out[0]).toEqual({ id: 's1', quote: 'Booked at night and talked the same evening. Simple and private.', name: 'R.', meta: 'Stress · 1 session', rating: 4 });
    expect(out).toHaveLength(HOME_REVIEWS.length);
    expect(out.slice(1).every((r) => r.rating === 5)).toBe(true);
    expect(mergeReviews(null, [])).toEqual([]);
    expect(mergeReviews([{ id: 'z', quote: 'Fine', rating: 9 }], [])[0].rating).toBe(5);
  });

  test('reviewMeta', () => {
    expect(reviewMeta({ concern: 'Anxiety', sessions: 6 })).toBe('Anxiety · 6 sessions');
    expect(reviewMeta({})).toBe('');
  });
});

describe('articleArt', () => {
  test('each topic gets its soft picture; anything else the calm one', () => {
    expect(articleArt('Teen depression: signs, causes and how parents can help')).toBe('/design/home6/articles/family.webp');
    expect(articleArt('Seasonal depression: why mood can drop at certain times of year')).toBe('/design/home6/articles/mood.webp');
    expect(articleArt('Work burnout: signs and how to recover')).toBe('/design/home6/articles/work.webp');
    expect(articleArt('Panic attacks explained')).toBe('/design/home6/articles/anxiety.webp');
    expect(articleArt('When a marriage feels distant')).toBe('/design/home6/articles/couple.webp');
    expect(articleArt('Why you can’t sleep')).toBe('/design/home6/articles/sleep.webp');
    expect(articleArt('Living with grief')).toBe('/design/blog/covers/grief.webp');
    expect(articleArt('Healing after trauma')).toBe('/design/home6/articles/heal.webp');
    expect(articleArt('What therapy is like')).toBe('/design/home6/articles/calm.webp');
    expect(articleArt(undefined)).toBe('/design/home6/articles/calm.webp');
  });

  test('Latest articles draws the picture for each post, not the blog’s photo', () => {
    render(<LatestArticles articles={[{ slug: 'work-burnout', title: 'Work burnout: signs', image: 'https://cdn.example/stock.jpg' }]} />);
    const img = screen.getByRole('listitem').querySelector('img');
    expect(img.getAttribute('src')).toMatch(/home-articles.*work\.webp/);
    expect(img.getAttribute('src')).not.toContain('stock.jpg');
  });
});

describe('Why people trust Koott', () => {
  test('the heading, the three points, the two numbers, two ornaments and the reviews', () => {
    const { container } = render(<WhyTrust reviews={[]} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Why people trust Koott' })).toBeInTheDocument();
    expect(container.querySelectorAll('img[src*="trust-union"]')).toHaveLength(2);
    expect(container.querySelectorAll('img[src*="ornament"]')).toHaveLength(2);
    expect(screen.getByText('Expert Clinical Care')).toBeInTheDocument();
    expect(screen.getByText('92%')).toBeInTheDocument();
    expect(screen.getByText('Google Rating')).toBeInTheDocument();
    const row = screen.getByRole('list', { name: 'What clients say' });
    const read = within(row).getAllByRole('listitem');
    expect(read).toHaveLength(HOME_REVIEWS.length);
    // The loop's second copy is there for the seam, hidden from assistive tech.
    expect(row.querySelectorAll('li[aria-hidden="true"]')).toHaveLength(HOME_REVIEWS.length);
    expect(row).toHaveClass('km-loop-marquee');
    expect(row.style.getPropertyValue('--rv-n')).toBe(String(HOME_REVIEWS.length));
  });

  test('the marquee stops while held, and the keyboard toggle pauses and plays it', () => {
    const { container } = render(<ReviewMarquee reviews={mergeReviews([], HOME_REVIEWS.slice(0, 2))} />);
    const box = container.firstChild;
    const viewport = box.firstChild;
    fireEvent.pointerDown(viewport);
    expect(box.className).toMatch(/isPaused/);
    fireEvent.pointerUp(viewport);
    expect(box.className).not.toMatch(/isPaused/);
    const toggle = screen.getByRole('button', { name: 'Pause the reviews' });
    act(() => toggle.click());
    expect(screen.getByRole('button', { name: 'Play the reviews' })).toHaveAttribute('aria-pressed', 'true');
    expect(box.className).toMatch(/isPaused/);
  });

  test('no reviews: no row', () => {
    const { container } = render(<ReviewMarquee reviews={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('the WhatsApp band in two places', () => {
  test('Figma’s words; `only` marks the copy for phones or laptops, each with its own heading id', () => {
    render(<><WhatsAppBand only="laptop" /><WhatsAppBand only="phone" /></>);
    const [laptop, phone] = screen.getAllByRole('heading', { level: 2, name: /Not sure, who to choose\?/ });
    expect(laptop.id).toBe('home-whatsapp-laptop');
    expect(phone.id).toBe('home-whatsapp-phone');
    expect(laptop.closest('section').className).toMatch(/onlyLaptop/);
    expect(phone.closest('section').className).toMatch(/onlyPhone/);
  });
});

describe('Your first session and the closing card', () => {
  test('the pill sits inside the card, after the steps', () => {
    const { container } = render(<FirstSession />);
    const link = screen.getByRole('link', { name: 'Book your first session' });
    expect(container.querySelector('ol').compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(link.closest('[class*="card"]')).not.toBeNull();
  });

  test('the closing card draws Figma’s green arc, horizon and the clover face with its eyes and smile', () => {
    const { container } = render(<HomeCta />);
    for (const part of ['cta-curve', 'cta-horizon', 'cta-face', 'cta-glow', 'cta-eye-left', 'cta-eye-right', 'cta-smile']) {
      expect(container.querySelector(`img[src*="${part}"]`)).not.toBeNull();
    }
    expect(screen.getByRole('link', { name: 'Book a session' })).toBeInTheDocument();
  });
});
