/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from '../Button';
import { Chip, ChipGroup } from '../Chip';
import { Icon, ICONS } from '../Icon';
import { IconButton } from '../IconButton';
import { Avatar, initialsOf } from '../Avatar';
import { Segment, Segmented, SegmentedList } from '../Segmented';
import { Stars } from '../Stars';
import { StatusPill } from '../StatusPill';
import { Tab, TabList, TabPanel, Tabs } from '../Tabs';
import { ExitingToastQueue, ToastBody, ToastRegion, showToast, toastQueue } from '../Toast';

// Story 1.3: the action, display and state parts.

describe('Button', () => {
  test('presses call onPress', async () => {
    const onPress = jest.fn();
    render(<Button onPress={onPress}>Continue</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('loading keeps the label (so the width and the name stay) and ignores presses', async () => {
    const onPress = jest.fn();
    const { rerender } = render(<Button onPress={onPress}>Pay ₹1,499</Button>);
    const button = screen.getByRole('button', { name: 'Pay ₹1,499' });
    await userEvent.click(button);
    expect(onPress).toHaveBeenCalledTimes(1);

    rerender(<Button onPress={onPress} loading>Pay ₹1,499</Button>);
    const busy = screen.getByRole('button', { name: /Pay ₹1,499/ });
    expect(busy).toBe(button); // the same element: nothing remounts or reflows
    expect(busy).toHaveAttribute('data-pending', 'true');
    // The label is still inside, in the same box (it is only made transparent),
    // so the button's width is the label's width as before.
    expect(busy).toHaveTextContent('Pay ₹1,499');
    await userEvent.click(busy);
    await userEvent.click(busy);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('disabled ignores presses', async () => {
    const onPress = jest.fn();
    render(<Button onPress={onPress} isDisabled>Book</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Book' }));
    expect(onPress).not.toHaveBeenCalled();
  });

  test('href renders a link that looks like a button', () => {
    render(<Button kind="quiet" href="/faq">FAQ</Button>);
    expect(screen.getByRole('link', { name: 'FAQ' })).toHaveAttribute('href', '/faq');
  });
});

describe('IconButton', () => {
  test('has the name it is given', () => {
    render(<IconButton icon="arrow-left" aria-label="Back" />);
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument();
  });

  test('refuses to render without an accessible name', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<IconButton icon="x-close" />)).toThrow(/accessible name/);
    expect(() => render(<IconButton icon="x-close" aria-label="  " />)).toThrow(/accessible name/);
    spy.mockRestore();
  });
});

describe('Icon', () => {
  test('decorative icons are hidden; labelled ones are images', () => {
    const { container } = render(
      <>
        <Icon name="calendar" />
        <Icon name="shield-tick" label="Private and secure" />
      </>,
    );
    const [decorative] = container.querySelectorAll('svg[data-icon="calendar"]');
    expect(decorative).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('img', { name: 'Private and secure' })).toBeInTheDocument();
  });

  test('the whole core set comes from @untitledui/icons, at 16, 20 and 24', () => {
    for (const name of Object.keys(ICONS)) {
      for (const size of [16, 20, 24]) {
        const { container, unmount } = render(<Icon name={name} size={size} />);
        const svg = container.querySelector('svg');
        expect(svg).toHaveAttribute('width', String(size));
        unmount();
      }
    }
    expect(() => render(<Icon name="calendar" size={18} />)).toThrow(/size 18/);
  });
});

describe('ChipGroup', () => {
  test('single selection, moved with the arrow keys', async () => {
    const onChange = jest.fn();
    render(
      <ChipGroup aria-label="Concern" selectionMode="single" defaultSelectedKeys={['any']} onSelectionChange={onChange}>
        <Chip id="any">Any</Chip>
        <Chip id="anxiety">Anxiety</Chip>
        <Chip id="stress">Stress</Chip>
      </ChipGroup>,
    );
    await userEvent.tab();
    expect(screen.getByRole('radio', { name: 'Any' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Anxiety' })).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(screen.getByRole('radio', { name: 'Anxiety' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Any' })).toHaveAttribute('aria-checked', 'false');
    expect([...onChange.mock.calls.at(-1)[0]]).toEqual(['anxiety']);
  });

  test('multiple selection', async () => {
    render(
      <ChipGroup aria-label="Language" selectionMode="multiple">
        <Chip id="ml">Malayalam</Chip>
        <Chip id="en">English</Chip>
      </ChipGroup>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Malayalam' }));
    await userEvent.click(screen.getByRole('button', { name: 'English' }));
    expect(screen.getByRole('button', { name: 'Malayalam' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('button', { name: 'Malayalam' })).toHaveFocus();
  });
});

describe('Tabs and Segmented', () => {
  test('Tabs move with the arrow keys and show their panel', async () => {
    render(
      <Tabs defaultSelectedKey="about">
        <TabList aria-label="Therapist">
          <Tab id="about">About</Tab>
          <Tab id="reviews">Reviews</Tab>
        </TabList>
        <TabPanel id="about">About text</TabPanel>
        <TabPanel id="reviews">Reviews text</TabPanel>
      </Tabs>,
    );
    await userEvent.tab();
    expect(screen.getByRole('tab', { name: 'About' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Reviews' })).toHaveFocus();
    expect(screen.getByRole('tab', { name: 'Reviews' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Reviews text');
  });

  test('Segmented is a tab list too', async () => {
    render(
      <Segmented defaultSelectedKey="upcoming">
        <SegmentedList aria-label="Sessions">
          <Segment id="upcoming">Upcoming</Segment>
          <Segment id="past">Past</Segment>
        </SegmentedList>
        <TabPanel id="upcoming">Soon</TabPanel>
        <TabPanel id="past">Before</TabPanel>
      </Segmented>,
    );
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Past' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Before');
  });
});

describe('Stars', () => {
  test('display names the rating and shows the number', () => {
    render(<Stars value={4.9} />);
    expect(screen.getByRole('img', { name: '4.9 out of 5 stars' })).toBeInTheDocument();
    expect(screen.getByText('4.9')).toBeInTheDocument();
  });

  test('input is a radio group: click and arrow keys set the rating', async () => {
    const onChange = jest.fn();
    render(<Stars input label="Rate your session" onChange={onChange} />);
    const group = screen.getByRole('radiogroup', { name: 'Rate your session' });
    expect(group).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: '3 stars' }));
    expect(onChange).toHaveBeenLastCalledWith(3);
    expect(screen.getByRole('radio', { name: '3 stars' })).toBeChecked();
    await userEvent.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith(4);
    expect(screen.getByRole('radio', { name: '4 stars' })).toBeChecked();
  });

  test('input needs a label', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Stars input />)).toThrow(/label/);
    spy.mockRestore();
  });
});

describe('display parts', () => {
  test('StatusPill carries its words', () => {
    render(<StatusPill tone="success">Paid</StatusPill>);
    expect(screen.getByText('Paid')).toBeInTheDocument();
  });

  test('Avatar: initials named by the person, photo with alt', () => {
    expect(initialsOf('Asha Menon')).toBe('AM');
    expect(initialsOf('Irene')).toBe('I');
    render(
      <>
        <Avatar name="Asha Menon" size={32} />
        <Avatar name="Irene Cherian" src="/x.jpg" size={64} />
      </>,
    );
    expect(screen.getByRole('img', { name: 'Asha Menon' })).toHaveTextContent('AM');
    expect(screen.getByAltText('Irene Cherian')).toBeInTheDocument();
    expect(() => render(<Avatar name="x" size={36} />)).toThrow(/size 36/);
  });
});

describe('Toast', () => {
  afterEach(() => {
    act(() => {
      for (const t of toastQueue.visibleToasts) toastQueue.close(t.key);
    });
  });

  test('showToast puts the message in the region', async () => {
    render(<ToastRegion />);
    act(() => {
      showToast('Link copied');
    });
    expect(await screen.findByText('Link copied')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Notifications' })).toBeInTheDocument();
  });

  test('closing plays the exit first (data-closing), then removes the toast (D7b)', async () => {
    const queue = new ExitingToastQueue({ maxVisibleToasts: 1 });
    render(<ToastRegion queue={queue} />);
    let key;
    act(() => { key = queue.add({ text: 'Saved' }); });
    const el = (await screen.findByText('Saved')).closest('[data-k-toast]');
    let finish;
    el.getAnimations = () => [{ finished: new Promise((r) => { finish = r; }) }];
    act(() => { queue.close(key); });
    expect(el).toHaveAttribute('data-closing');
    expect(queue.visibleToasts).toHaveLength(1);
    act(() => { queue.close(key); }); // a second close while leaving is ignored
    await act(async () => { finish(); });
    expect(queue.visibleToasts).toHaveLength(0);
    expect(screen.queryByText('Saved')).toBeNull();
  });

  test('ToastBody draws the look without the queue', () => {
    render(<ToastBody text="Saved" />);
    expect(screen.getByText('Saved')).toBeInTheDocument();
  });
});
