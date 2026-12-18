/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { CardCarousel } from '../CardCarousel';
import { HubHero, HubSearch } from '../HubHero';
import { SelfCheckBand } from '../SelfCheckBand';
import { TOPIC_SHAPES, TopicGroup, TopicRow, TopicShape } from '../TopicRow';
import { WhatsAppNudge } from '../WhatsAppNudge';
import { ConcernsHub } from '@/components/features/concerns-hub/ConcernsHub';
import { HUB_COPY, HUB_FEATURED, hubGroups } from '@/data/concernsHub';

beforeAll(() => {
  Element.prototype.scrollIntoView = function scrollIntoView() {};
  Element.prototype.scrollBy = function scrollBy() {};
});

// Story 7.2: the hub parts, props only; each draws nothing without its data.
describe('hub sections', () => {
  test('each part draws nothing without its data', () => {
    const { container } = render(
      <>
        <TopicGroup title="T" rows={[]} />
        <WhatsAppNudge />
        <SelfCheckBand />
        <CardCarousel title="T" items={[]} />
      </>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  test('TopicRow: one link with its label; Figma\'s shapes, the half and pill drawn as Figma does', () => {
    render(<TopicRow href="/anxiety-treatment" label="Anxiety and stress" shape="ring" colour="lime" />);
    const link = screen.getByRole('link', { name: 'Anxiety and stress' });
    expect(link).toHaveAttribute('href', '/anxiety-treatment');
    expect(link.querySelector('img[src="/design/concerns/shapes/ring-lime.svg"]')).not.toBeNull();
    const { container } = render(
      <>
        <TopicShape shape="half" colour="blue" />
        <TopicShape shape="pill" colour="amber" />
        <TopicShape shape="ring" colour="nope" />
      </>,
    );
    expect(container.querySelector('img[src="/design/concerns/shapes/half-blue.svg"]')).toHaveAttribute('height', '12');
    expect(container.querySelectorAll('span[aria-hidden="true"]')).toHaveLength(2);
    expect(Object.values(TOPIC_SHAPES).flat()).toHaveLength(17);
  });

  test('TopicGroup: its heading over a list of row links', () => {
    render(<TopicGroup id="feelings" title="Feelings" rows={[{ slug: 'a', label: 'Anger', shape: 'star', colour: 'orange', href: '/emotional-self-regulation' }]} />);
    const group = screen.getByRole('region', { name: 'Feelings' });
    expect(within(group).getByRole('heading', { level: 3, name: 'Feelings' })).toBeInTheDocument();
    expect(within(group).getByRole('link', { name: 'Anger' })).toHaveAttribute('href', '/emotional-self-regulation');
  });

  test('WhatsAppNudge and SelfCheckBand carry their words and links', () => {
    render(
      <>
        <WhatsAppNudge title="Not sure who to choose?" text="Ask our care team on WhatsApp." action={{ label: 'Chat', href: 'https://wa.me/1' }} />
        <SelfCheckBand title="Not sure what to call it?" text="A line." items={[{ title: 'Self Assessment Test', meta: '10 questions, 3 minutes', href: '/assessments' }]} link={{ label: 'What is stress?', href: '/burnout-recovery' }} />
      </>,
    );
    expect(screen.getByRole('link', { name: 'Chat' })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('heading', { level: 2, name: 'Not sure what to call it?' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Self Assessment Test/ })).toHaveAttribute('href', '/assessments');
    expect(screen.getByRole('link', { name: 'What is stress?' })).toHaveAttribute('href', '/burnout-recovery');
  });

  test('CardCarousel: a focusable row of card links, a dot per card, previous and next buttons', () => {
    // jsdom lays nothing out: make the row wider than its box, as on a phone.
    const sw = jest.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(900);
    const cw = jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390);
    render(<CardCarousel id="c" title="People often start here" items={HUB_FEATURED} />);
    const rail = screen.getByRole('list', { name: 'People often start here' });
    expect(rail).toHaveAttribute('tabindex', '0');
    expect(within(rail).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/anxiety-treatment', '/depression-treatment', '/online-couples-therapy']);
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
    expect(document.querySelectorAll('[aria-hidden="true"] > span')).toHaveLength(3);
    sw.mockRestore();
    cw.mockRestore();
  });

  test('HubHero: the headline at h2 by default; HubSearch is a labelled search box that never submits', () => {
    const onChange = jest.fn();
    const onSubmit = jest.fn();
    render(
      <HubHero title="What's on your mind?" lead="A line." art={{ src: '/design/concerns/cloud-hands.webp' }}>
        <HubSearch label="Search concerns" placeholder="Try anxiety, sleep or anger" value="" onChange={onChange} onSubmit={onSubmit} />
      </HubHero>,
    );
    expect(screen.getByRole('heading', { level: 2, name: "What's on your mind?" })).toBeInTheDocument();
    const box = screen.getByRole('searchbox', { name: 'Search concerns' });
    fireEvent.change(box, { target: { value: 'sleep' } });
    expect(onChange).toHaveBeenCalledWith('sleep');
    fireEvent.submit(screen.getByRole('search'));
    expect(onSubmit).toHaveBeenCalled();
  });
});

describe('ConcernsHub (the /counselling island)', () => {
  const renderHub = () => render(
    <ConcernsHub copy={HUB_COPY} art={{ src: '/x.webp' }} featured={HUB_FEATURED} groups={hubGroups()} noMatchHref="https://wa.me/918606040400" />,
  );

  test('every row is there before any search, Figma\'s groups then All conditions', () => {
    renderHub();
    const titles = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(titles).toEqual(['Feelings', 'Relationships', 'Life events', 'Conditions', 'Children and teens', 'All conditions']);
    expect(screen.getAllByRole('link', { name: /^Anxiety and stress/ })).toHaveLength(2); // the card and the row
  });

  test('typing filters the rows by label; "sleep" leaves the sleep page', () => {
    renderHub();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search concerns' }), { target: { value: 'sleep' } });
    const browse = screen.getByRole('region', { name: 'Browse by topic' });
    expect(within(browse).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/sleep-disorder-treatment']);
    expect(screen.queryByRole('region', { name: 'People often start here' })).toBeNull();
  });

  test('nothing matching shows the no-match line with the WhatsApp link', () => {
    renderHub();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search concerns' }), { target: { value: 'qqqq' } });
    expect(screen.getByText(/Nothing matches that yet/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Chat on WhatsApp' })).toHaveAttribute('href', 'https://wa.me/918606040400');
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search concerns' }), { target: { value: '' } });
    expect(screen.queryByText(/Nothing matches that yet/)).toBeNull();
  });
});
