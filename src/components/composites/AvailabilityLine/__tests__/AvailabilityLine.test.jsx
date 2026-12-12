/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { AvailabilityLine, availabilityText } from '..';

// Story 3.1: the card's "Next available" line as a shared part. Fixed instants,
// read in Asia/Kolkata (whenLabel takes the zone from Intl, mocked here).
const NOW = new Date('2026-12-08T04:30:00.000Z'); // Tue 8 Dec, 10:00 IST
const FAKE = { now: NOW, doNotFake: ['queueMicrotask', 'nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'MessageChannel'] };
const realResolved = Intl.DateTimeFormat.prototype.resolvedOptions;

beforeEach(() => {
  jest.useFakeTimers(FAKE);
  jest.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')
    .mockImplementation(function resolvedOptions() { return { ...realResolved.call(this), timeZone: 'Asia/Kolkata' }; });
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

const inMin = (m) => new Date(NOW.getTime() + m * 60_000).toISOString();

describe('availabilityText', () => {
  test('within the hour: "Next available in" with the bolt, no slot count', () => {
    expect(availabilityText({ nextAt: inMin(16), slotsOnDay: 3 })).toEqual({ label: 'Next available in', value: '16 min', bolt: true, slots: 0 });
    expect(availabilityText({ nextAt: inMin(1), slotsOnDay: 1 }).value).toBe('Under a minute');
  });

  test('later: the day and time, and the other starts left that day', () => {
    expect(availabilityText({ nextAt: inMin(150), slotsOnDay: 3 })).toEqual({ label: 'Next available', value: 'Today, 12:30 PM', bolt: false, slots: 2 });
    expect(availabilityText({ nextAt: inMin(1560), slotsOnDay: 1 })).toEqual({ label: 'Next available', value: 'Tomorrow, 12:00 PM', bolt: false, slots: 0 });
  });

  test('no start: "Ask for a time"', () => {
    expect(availabilityText({ nextAt: null, slotsOnDay: null }).value).toBe('Ask for a time');
  });

  test('before hydration a known start is a blank of the same height, never a time', () => {
    expect(availabilityText({ nextAt: inMin(16), slotsOnDay: 3, hydrated: false })).toEqual({ label: 'Next available', value: ' ', bolt: false, slots: 2 });
  });
});

describe('AvailabilityLine', () => {
  test('draws the label, the value and the slot pill', () => {
    render(<AvailabilityLine nextAt={inMin(150)} slotsOnDay={2} />);
    expect(screen.getByText('Next available')).toBeInTheDocument();
    expect(screen.getByText('Today, 12:30 PM')).toBeInTheDocument();
    expect(screen.getByText('+1 slot')).toBeInTheDocument();
  });

  test('the bolt only when immediate', () => {
    const { container, rerender } = render(<AvailabilityLine nextAt={inMin(20)} slotsOnDay={2} />);
    expect(screen.getByText('20 min')).toBeInTheDocument();
    expect(container.querySelector('img[src="/design/card2/flash.svg"]')).not.toBeNull();
    rerender(<AvailabilityLine nextAt={null} />);
    expect(screen.getByText('Ask for a time')).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
  });
});
