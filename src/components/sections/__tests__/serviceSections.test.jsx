/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { Breadcrumb } from '../Breadcrumb';
import { ConditionChips } from '../ConditionChips';
import { ContentTeasers } from '../ContentTeasers';
import { CtaBand } from '../CtaBand';
import { DarkList } from '../DarkList';
import { FaqSection } from '../FaqSection';
import { HelplineCard } from '../HelplineCard';
import { HospitalAccordion, mapsHref } from '../HospitalAccordion';
import { NumberedList } from '../NumberedList';
import { PillLink } from '../PillLink';
import { PlanGrid } from '../PlanGrid';
import { ReviewsRow } from '../ReviewsRow';
import { ServiceHero } from '../ServiceHero';
import { ShapeCardGrid } from '../ShapeCardGrid';
import { StatTiles } from '../StatTiles';
import { Steps } from '../Steps';
import { SymptomChecklist, checklistResult, DEFAULT_RESULT } from '../SymptomChecklist';
import { TextSection } from '../TextSection';
import { TherapistRow } from '../TherapistRow';
import { TileGrid } from '../TileGrid';
import { VerifiedByPill } from '../VerifiedByPill';

beforeAll(() => {
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  window.HTMLMediaElement.prototype.pause = () => {};
  window.HTMLMediaElement.prototype.load = () => {};
  Element.prototype.scrollTo = function scrollTo() {};
});

// Story 7.1: the service pages' sections, props only; each draws nothing without its data.
describe('service page sections', () => {
  test('each section draws nothing without its data', () => {
    const empty = [
      <StatTiles key="a" />, <Steps key="b" />, <ShapeCardGrid key="c" />, <PlanGrid key="d" />, <ReviewsRow key="e" />,
      <CtaBand key="f" />, <TextSection key="g" />, <NumberedList key="h" />, <DarkList key="i" />, <SymptomChecklist key="j" />,
      <ContentTeasers key="k" posts={null} />, <FaqSection key="l" />, <HospitalAccordion key="m" />, <HelplineCard key="n" />,
      <TherapistRow key="o" therapists={null} title="T" />, <TileGrid key="p" />, <Breadcrumb key="q" />, <VerifiedByPill key="r" />, <ConditionChips key="s" title="T" />,
    ];
    const { container } = render(<div>{empty}</div>);
    expect(container.firstChild).toBeEmptyDOMElement();
  });

  test('hero: one h1, breadcrumb with the current page, the pill, two buttons', () => {
    render(
      <ServiceHero
        breadcrumb={[{ label: 'Individual' }, { label: 'Anxiety' }]}
        title="Anxiety treatment"
        subtitle="Line"
        verifier={{ name: 'Shuhaima Hanna Katti', role: 'Health Psychologist' }}
        actions={[{ label: 'Book Now', href: '/book-malayali-psychologists' }, { label: 'Whatsapp Us', href: 'https://wa.me/1', tone: 'light', external: true }]}
      />,
    );
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent('Individual/Anxiety');
    expect(screen.getByText('Anxiety')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Shuhaima Hanna Katti')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Book Now' })).toHaveAttribute('href', '/book-malayali-psychologists');
    expect(screen.getByRole('link', { name: 'Whatsapp Us' })).toHaveAttribute('target', '_blank');
  });

  test('ConditionChips (D6.3): a heading, the line, one link per chip and "and more"', () => {
    render(<ConditionChips title="Conditions We Treat" subtitle="Line" items={[{ label: 'Anxiety', href: '/anxiety-treatment' }, { label: 'x' }]} more={{ label: 'and more', href: '/counselling' }} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Conditions We Treat' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Anxiety' })).toHaveAttribute('href', '/anxiety-treatment');
    expect(screen.getByRole('link', { name: 'and more' })).toHaveAttribute('href', '/counselling');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  test('TherapistRow (D6.3): the subtitle line under the heading', () => {
    render(<TherapistRow title="Meet Our Psychologists" subtitle="Qualified" therapists={[{ row: { id: 't1', name: 'Meera Nair' } }]} moreHref="/book-malayali-psychologists" moreLabel="See all therapists" />);
    expect(screen.getByRole('heading', { level: 2, name: 'Meet Our Psychologists' }).nextElementSibling).toHaveTextContent('Qualified');
    expect(screen.getByRole('link', { name: /See all therapists/ })).toHaveAttribute('href', '/book-malayali-psychologists');
  });

  test('PillLink: internal and external', () => {
    render(<><PillLink href="/a">A</PillLink><PillLink href="https://x" external>B</PillLink></>);
    expect(screen.getByRole('link', { name: 'A' })).not.toHaveAttribute('target');
    expect(screen.getByRole('link', { name: 'B' })).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('plans show the data\'s figure as "Starting from ₹"; a plan without one shows none', () => {
    render(<PlanGrid title="Plans" items={[{ name: 'Individual', body: 'b', from: 749 }, { name: 'Free', body: 'c' }]} />);
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Starting from₹749');
    expect(items[1]).not.toHaveTextContent('Starting from');
  });

  test('plan cards (story 8.2): one PlanCard per entry in a list, no heading without a title, empty draws nothing', () => {
    const { container, rerender } = render(<PlanGrid cards={[
      { key: 'a', name: 'Single Session', label: '', price: 749, unit: 'per session', includes: ['One session'], cta: { label: 'Buy Now', href: '/x' } },
      { key: 'b', name: 'Wellbeing', label: '', price: 'Contact us', unit: '', includes: [] },
    ]} />);
    expect(container.querySelectorAll('li [data-plan-card]')).toHaveLength(2);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Single Session', 'Wellbeing']);
    rerender(<PlanGrid cards={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  test('reviews: a dot per card, the current one marked, the row focusable', () => {
    render(<ReviewsRow title="Stories" items={[{ quote: 'q1', who: 'Divya, 37 years' }, { quote: 'q2', who: '' }]} />);
    expect(screen.getByText('Divya, 37 years')).toBeInTheDocument();
    // The dots only show the position: not buttons, hidden from assistive tech; the row itself is focusable.
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByRole('list', { name: 'Stories' })).toHaveAttribute('tabindex', '0');
    const dots = document.querySelectorAll('[aria-hidden="true"] > span');
    expect(dots).toHaveLength(2);
    expect(dots[0]).toHaveAttribute('data-current', '');
    expect(dots[1]).not.toHaveAttribute('data-current');
  });

  test('checklist keeps today\'s rule and words', () => {
    expect(checklistResult({ ticked: 0, total: 5 })).toBeNull();
    expect(checklistResult({ ticked: 2, total: 5 })).toEqual({ many: false, text: 'You ticked 2 of 5. Recognising a sign or two is common and not a diagnosis.' });
    expect(checklistResult({ ticked: 3, total: 5 })).toEqual({ many: true, text: DEFAULT_RESULT });
    expect(checklistResult({ ticked: 1, total: 5, crisis: true, result: 'R' })).toEqual({ many: true, text: 'R' });

    const items = ['a', 'b', 'c', 'd'].map((t) => ({ title: `Sign ${t}`, body: 'x' }));
    render(<SymptomChecklist title="Signs" items={items} result="Talk to us." bookHref="/book-malayali-psychologists" />);
    const boxes = screen.getAllByRole('checkbox');
    fireEvent.click(boxes[0]);
    expect(screen.getByText('You ticked 1 of 4. Recognising a sign or two is common and not a diagnosis.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Book a session' })).toBeNull();
    fireEvent.click(boxes[1]);
    fireEvent.click(boxes[2]);
    expect(screen.getByText('Talk to us.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Book a session' })).toHaveAttribute('href', '/book-malayali-psychologists');
  });

  test('a crisis page lists the helplines from the first tick', () => {
    render(<SymptomChecklist title="Signs" items={[{ title: 'A' }]} crisis bookHref="/b" />);
    fireEvent.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('link', { name: 'Tele-MANAS 14416' })).toHaveAttribute('href', 'tel:14416');
    expect(screen.getByRole('link', { name: 'KIRAN 1800-599-0019' })).toHaveAttribute('href', 'tel:18005990019');
  });

  test('FAQ: every answer is in the page; a question opens its answer', () => {
    render(<FaqSection items={[{ q: 'Q1', a: 'A1' }, { q: 'Q2', a: ['A2a', 'A2b'] }]} />);
    expect(screen.getByRole('heading', { level: 2, name: 'FAQ’s' })).toBeInTheDocument();
    const q1 = screen.getByRole('button', { name: 'Q1' });
    expect(q1).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(q1);
    expect(q1).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('A1')).toBeVisible();
    expect(screen.getByText('A2b')).toBeInTheDocument();
  });

  test('hospitals open to a maps search; helplines are call links', () => {
    render(<>
      <HospitalAccordion aria-label="Hospitals" items={['Rashid Hospital']} />
      <HelplineCard title="Help" lines={[{ label: 'Center:', number: '800-4673 (800-HOPE)' }, { label: 'F:', number: '800-111' }]} closing="Remember." />
    </>);
    const row = screen.getByRole('button', { name: 'Rashid Hospital' });
    fireEvent.click(row);
    expect(screen.getByRole('link', { name: 'Open in Google Maps' })).toHaveAttribute('href', mapsHref('Rashid Hospital'));
    expect(mapsHref('Rashid Hospital')).toBe('https://www.google.com/maps/search/?api=1&query=Rashid%20Hospital');
    expect(screen.getByRole('link', { name: /800-4673/ })).toHaveAttribute('href', 'tel:8004673');
    expect(screen.getByRole('link', { name: /800-111/ })).toHaveAttribute('href', 'tel:800111');
  });

  test('bands: tone picks the button; a title list breaks into lines', () => {
    render(<CtaBand tone="dark" title={['If you think you need help!', 'Koott is here drop us a whatsapp.']} action={{ label: 'Chat', href: 'https://wa.me/1', external: true }} />);
    const h = screen.getByRole('heading', { level: 2 });
    expect(h.children).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Chat' })).toHaveAttribute('target', '_blank');
  });

  test('lists, tiles, teasers and steps carry their words', () => {
    render(<>
      <NumberedList items={[{ title: 'One', body: 'a' }]} />
      <DarkList title="Points" intro="Lead" items={[{ title: 'T', body: 'b' }, { body: 'c' }]} />
      <TileGrid items={[{ title: 'Individual', body: 'Therapy for me' }]} />
      <ContentTeasers title="Confused, how to start?" posts={[{ title: 'Post', href: '/blog/p', image: null }]} more={{ label: 'View More', href: '/blog' }} />
      <Steps title="How" steps={[{ title: 'S1', body: 'b1' }, { title: 'S2', body: 'b2' }]} />
      <StatTiles items={[{ value: '9/10', label: 'l' }]} />
    </>);
    expect(screen.getByText('Lead')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Post' })).toHaveAttribute('href', '/blog/p');
    expect(screen.getByText('Step 2')).toBeInTheDocument();
    expect(screen.getByText('9/10')).toBeInTheDocument();
  });
});
