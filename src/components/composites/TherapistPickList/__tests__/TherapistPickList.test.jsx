/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { TherapistPickList } from '..';

const play = jest.fn().mockResolvedValue(true);
const pause = jest.fn();
jest.mock('../../VoiceRing', () => ({ useIntroAudio: () => ({ play: (...a) => play(...a), pause: (...a) => pause(...a) }) }));

const items = [
  { id: 'a', name: 'Irene Cherian', role: 'Consultant Psychologist', line: '3+ yrs, Malayalam and 1 more', photo: '/a.webp', voice: '/a.m4a', right: '₹1,299', rightSub: 'a session', selected: true },
  { id: 'b', name: 'Jalita James', role: 'Consultant Psychologist', line: '4+ yrs, Malayalam', photo: null, voice: null, right: '₹1,499', rightSub: 'a session' },
];
const tabs = [{ id: 'free', label: 'Free at 7:00 PM' }, { id: 'all', label: 'Everyone' }];

test('a row says who, and what it costs, and a tap picks it; the one chosen is pressed', () => {
  const onPick = jest.fn();
  render(<TherapistPickList items={items} tabs={tabs} tab="free" onTab={() => {}} onPick={onPick} />);
  expect(screen.getByRole('button', { name: /Irene Cherian.*₹1,299.*a session/ })).toHaveAttribute('aria-pressed', 'true');
  const other = screen.getByRole('button', { name: /Jalita James.*₹1,499/ });
  expect(other).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(other);
  expect(onPick).toHaveBeenCalledWith(items[1]);
});

test('hearing a voice does not pick the therapist, and no voice has no play button', async () => {
  const onPick = jest.fn();
  render(<TherapistPickList items={items} onPick={onPick} />);
  fireEvent.click(screen.getByRole('button', { name: 'Hear Irene Cherian' }));
  expect(play).toHaveBeenCalled();
  expect(onPick).not.toHaveBeenCalled();
  expect(await screen.findByRole('button', { name: 'Stop Irene Cherian' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Hear Jalita James' })).toBeNull();
});

test('the switch reports the tab; an empty list says so only when nothing is being read', () => {
  const onTab = jest.fn();
  const { rerender } = render(<TherapistPickList items={[]} tabs={tabs} tab="free" onTab={onTab} onPick={() => {}} busy empty="Nobody else is free" />);
  expect(screen.queryByText('Nobody else is free')).toBeNull();
  rerender(<TherapistPickList items={[]} tabs={tabs} tab="free" onTab={onTab} onPick={() => {}} empty="Nobody else is free" />);
  expect(screen.getByText('Nobody else is free')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: 'Everyone' }));
  expect(onTab).toHaveBeenCalledWith('all');
});
