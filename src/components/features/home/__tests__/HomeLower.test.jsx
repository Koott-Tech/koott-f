/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import OurServices from '@/components/features/home/OurServices';
import LatestArticles from '@/components/features/home/LatestArticles';
import HomeFaq from '@/components/features/home/HomeFaq';
import PromiseCard from '@/components/features/home/PromiseCard';
import WhatsAppBand from '@/components/features/home/WhatsAppBand';
import {
  PROMISE, RESCHEDULE_ANSWER, SERVICES, fromPrice, homeFaqGroups, promiseIndex, serviceHref,
} from '@/components/features/home/homeContent';
import { CANCELLATION_RULE, CANCEL_WINDOW_HOURS, REFUND_RULE } from '@/lib/policy';
import { SITE_PAGES } from '@/components/site/sitePages';
import { postHref } from '@/lib/blog/postHref';

// D2.4: Home below the therapist list (Figma 10699:12890, the 18 Dec SEO doc's order).

describe('homeContent (D2.4)', () => {
  test('the promise follows the 3rd card, or the last of a shorter list', () => {
    expect(promiseIndex(6)).toBe(2);
    expect(promiseIndex(3)).toBe(2);
    expect(promiseIndex(2)).toBe(1);
    expect(promiseIndex(0)).toBe(-1);
    expect(PROMISE.note).toBe(`Full refund with ${CANCEL_WINDOW_HOURS} hrs notice.`);
  });

  test('"From ₹…" only for a positive price; never a written price', () => {
    expect(fromPrice(1299)).toBe('₹1,299');
    expect(fromPrice(149999)).toBe('₹1,49,999');
    expect(fromPrice(null)).toBeNull();
    expect(fromPrice(0)).toBeNull();
    expect(fromPrice('1299')).toBeNull();
    expect(SERVICES.map((x) => x.key)).toEqual(['individual', 'couple', 'sexual', 'psychiatry', 'child', 'parenting', 'elderly', 'assessment']);
  });

  test('a service card opens its page once live, else the listing (filtered where it can be)', () => {
    const by = Object.fromEntries(SERVICES.map((x) => [x.key, x]));
    expect(serviceHref(by.couple)).toBe('/online-couples-therapy');
    expect(serviceHref(by.assessment)).toBe('/assessments');
    // D6.4b: the six service pages are live in SITE_PAGES; the cards follow.
    expect(serviceHref(by.individual)).toBe('/services/individual-therapy');
    expect(serviceHref(by.child)).toBe('/services/child-and-teen-care');
    expect(serviceHref(by.psychiatry)).toBe('/services/psychiatry-care');
    expect(serviceHref(by.sexual)).toBe('/services/sexual-care');
    expect(serviceHref(by.parenting)).toBe('/services/parenting-support');
    expect(serviceHref(by.elderly)).toBe('/services/elderly-care');
    // A page switched off falls back to the listing (filtered where it can be).
    const off = { ...SITE_PAGES, childTeenCare: { ...SITE_PAGES.childTeenCare, live: false }, psychiatryCare: { ...SITE_PAGES.psychiatryCare, live: false } };
    expect(serviceHref(by.child, off)).toBe('/book-malayali-psychologists?expertise=child-teen');
    expect(serviceHref(by.psychiatry, off)).toBe('/book-malayali-psychologists?q=Psychiatrist');
  });

  test('the FAQ: the FAQ page’s categories; the reschedule answer in lib/policy’s words', () => {
    const groups = homeFaqGroups();
    expect(groups.map((g) => g.label)).toEqual(['General', 'Appointments', 'Therapy', 'Payments', 'Privacy']);
    expect(groups.map((g) => g.id)).toEqual(['general', 'appointments', 'therapy', 'payments', 'privacy']);
    const resched = groups.flatMap((g) => g.items).find((f) => f.q === 'Can I reschedule or cancel?');
    expect(resched.a).toBe(RESCHEDULE_ANSWER);
    expect(RESCHEDULE_ANSWER).toContain(CANCELLATION_RULE);
    expect(RESCHEDULE_ANSWER).toContain(REFUND_RULE);
    expect(homeFaqGroups({ tabs: ['Empty', 'One'], groups: { One: [{ q: 'Q', a: 'A' }] } })).toEqual([
      { id: 'one', label: 'One', items: [{ q: 'Q', a: 'A' }] },
    ]);
  });
});

describe('sections', () => {
  test('Our Services: eight cards; a null price keeps the card without "From"', () => {
    render(<OurServices prices={{ individual: 1299, couple: null, psychiatry: 1699, assessment: null }} />);
    const cards = screen.getAllByRole('link');
    expect(cards).toHaveLength(8);
    const card = (key) => document.querySelector(`[data-service="${key}"]`);
    expect(card('individual')).toHaveTextContent('Individual TherapyFrom ₹1,299');
    expect(card('psychiatry')).toHaveTextContent('From ₹1,699');
    expect(card('couple')).not.toHaveTextContent('From');
    expect(card('couple')).toHaveAttribute('href', '/online-couples-therapy');
    expect(card('assessment')).toHaveTextContent('Learn more');
    expect(screen.getByRole('heading', { level: 2, name: 'Our Services' })).toBeInTheDocument();
  });

  test('Our Services with no prices read: no "From" anywhere', () => {
    const { container } = render(<OurServices />);
    expect(container).not.toHaveTextContent('From');
  });

  test('Latest articles: links through postHref; nothing drawn without posts', () => {
    const { rerender, container } = render(
      <LatestArticles articles={[{ slug: 'ocd-self-test', title: 'OCD self test', image: null }, { slug: '', title: 'No slug' }]} />,
    );
    const link = screen.getByRole('link', { name: /OCD self test/ });
    expect(link).toHaveAttribute('href', postHref('ocd-self-test'));
    expect(screen.getByRole('link', { name: /See all/ })).toHaveAttribute('href', '/blog');
    expect(screen.queryByText('No slug')).toBeNull();
    rerender(<LatestArticles articles={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  test('FAQ: the chips switch category; the first question of a category is open', async () => {
    render(<HomeFaq />);
    const chips = screen.getByRole('group', { name: 'Question categories' });
    expect(within(chips).getByRole('button', { name: 'General' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'What is Koott?' })).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(within(chips).getByRole('button', { name: 'Appointments' }));
    expect(screen.getByRole('button', { name: 'How do I book a session?' })).toHaveAttribute('aria-expanded', 'true');
    const resched = screen.getByRole('button', { name: 'Can I reschedule or cancel?' });
    expect(resched).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(resched);
    expect(resched).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(RESCHEDULE_ANSWER)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'What is Koott?' })).toBeNull();
  });

  test('the promise and the WhatsApp band', () => {
    render(<><PromiseCard /><WhatsAppBand /></>);
    expect(screen.getByText(PROMISE.title)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /Not sure, who to choose\?/ })).toBeInTheDocument();
    const chat = screen.getByRole('link', { name: /Let’s chat/ });
    expect(chat.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/918606040400\?text=/);
    expect(chat).toHaveAttribute('target', '_blank');
  });
});
