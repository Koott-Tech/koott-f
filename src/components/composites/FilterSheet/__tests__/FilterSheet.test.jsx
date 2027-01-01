/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { sheetManager } from '@/components/primitives/Sheet';
import { KIT_PANES, KIT_PEOPLE, KIT_VOCAB } from '@/app/kit/filterKitData';
import { withConditions } from '@/lib/filters/therapistFilters';
import { countMatches } from '@/lib/filters/selection';
import { FilterSheet } from '..';
import { showLabel } from '../FilterSheet';

// Story 3.15 (F3), 31 Dec design (D8 to D17): the staged sheet. Choices change the draft
// only; Show therapists applies and closes; any other close drops it.

beforeAll(() => { globalThis.CSS ||= { escape: (v) => v }; });
afterEach(() => sheetManager.closeAll());
const PEOPLE = withConditions(KIT_PEOPLE, KIT_VOCAB);

function Harness({ initial = {}, openOn = null, onApply = () => {}, count = (s) => countMatches(PEOPLE, s) }) {
  const [open, setOpen] = useState(false);
  const [applied, setApplied] = useState(initial);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Open filters</button>
      <output data-testid="applied">{JSON.stringify(applied)}</output>
      <FilterSheet
        isOpen={open}
        onOpenChange={setOpen}
        panes={KIT_PANES}
        applied={applied}
        openOn={openOn}
        count={count}
        onApply={(next, changed) => { setApplied(next); onApply(next, changed); }}
      />
    </>
  );
}
const open = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Open filters' }));
  return screen.findByRole('dialog', { name: 'Filters' });
};
const applied = () => JSON.parse(screen.getByTestId('applied').textContent);
const gone = () => waitFor(() => expect(screen.queryByRole('dialog', { name: 'Filters' })).toBeNull());
const click = (within_, role, name) => userEvent.click(within_.getByRole(role, { name }));

test('opens on the first tab; the button counts who fits; Clear all is off with nothing chosen', async () => {
  render(<Harness />);
  const d = within(await open());
  expect(d.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Therapist type', 'Conditions', 'Expertise', 'Approaches', 'Languages', 'Availability', 'Price']);
  expect(d.getByRole('tab', { name: 'Therapist type' })).toHaveAttribute('aria-selected', 'true');
  expect(d.getByRole('button', { name: 'Clear all' })).toBeDisabled();
  await click(d, 'button', 'Show 3 therapists');
  await gone();
  expect(applied()).toEqual({});
});

test('choices change the draft only; Show applies it, reports what changed and closes', async () => {
  const onApply = jest.fn();
  render(<Harness openOn="language" onApply={onApply} />);
  const d = within(await open());
  await click(d, 'checkbox', 'Tamil');
  expect(d.getByRole('tab', { name: 'Languages, 1 chosen' })).toBeInTheDocument();
  await click(d, 'tab', 'Availability');
  await click(d, 'radio', 'Today');
  await click(d, 'checkbox', 'Video call');
  await click(d, 'tab', 'Price');
  await click(d, 'radio', 'Under ₹2,000');
  expect(applied()).toEqual({});
  await click(d, 'button', 'Show 1 therapist');
  await gone();
  expect(onApply).toHaveBeenCalledWith({ language: ['Tamil'], availability: ['today'], mode: ['online'], price: ['under-2000'] }, ['language', 'availability', 'mode', 'price']);
});

test('Clear all clears the draft; Esc keeps the old filters; the next open starts from them', async () => {
  render(<Harness initial={{ language: ['Tamil'] }} />);
  const d = within(await open());
  expect(d.getByRole('tab', { name: 'Languages, 1 chosen' })).toHaveAttribute('aria-selected', 'true');
  await click(d, 'button', 'Clear all');
  expect(d.getByRole('checkbox', { name: 'Tamil' })).not.toBeChecked();
  await userEvent.keyboard('{Escape}');
  await gone();
  expect(applied()).toEqual({ language: ['Tamil'] });
  expect(within(await open()).getByRole('checkbox', { name: 'Tamil' })).toBeChecked();
});

test('the therapist type is one choice, and replaces an older role link', async () => {
  render(<Harness initial={{ qualification: ['role-psychiatrist', 'degree-md'] }} />);
  const d = within(await open());
  expect(d.getByRole('radio', { name: 'All Therapists' })).not.toBeChecked();
  await click(d, 'radio', 'Consultant Psychologist');
  await click(d, 'radio', 'Clinical Psychologist');
  await click(d, 'button', 'Show 1 therapist');
  await gone();
  expect(applied()).toEqual({ type: ['clinical-psychologist'] });
});

test('the search also looks in the other tabs; nothing found has a way back (D15, D16)', async () => {
  render(<Harness openOn="condition" />);
  const d = within(await open());
  await userEvent.type(d.getByRole('searchbox', { name: 'Search conditions' }), 'sle');
  expect(d.getByRole('checkbox', { name: /ep problems$/ })).toBeInTheDocument();
  expect(d.getByText('Related, in Expertise')).toBeInTheDocument();
  expect(d.queryByRole('checkbox', { name: 'Anxiety' })).toBeNull();
  await click(d, 'checkbox', /^Sle ?ep$/); // the typed letters are marked
  expect(d.getByRole('tab', { name: 'Expertise, 1 chosen' })).toBeInTheDocument();
  await click(d, 'button', 'Clear the search');
  await userEvent.type(d.getByRole('searchbox'), 'astro');
  expect(d.getByText('Nothing for “astro”')).toBeInTheDocument();
  await click(d, 'button', 'See the list');
  expect(d.getByRole('checkbox', { name: 'Anxiety' })).toBeInTheDocument();
});

test('nobody fits: the button is off and the card names the filter to drop (D17)', async () => {
  // Two speak English; only Tamil rules both out.
  render(<Harness initial={{ language: ['Tamil'], expertise: ['stress-management'], price: ['under-1000'] }} />);
  const d = within(await open());
  expect(d.getByRole('button', { name: 'Show therapists' })).toBeDisabled();
  expect(d.getByText('No one fits all of this yet')).toBeInTheDocument();
  expect(d.getByText('Tamil is the hardest to match.')).toBeInTheDocument();
  await click(d, 'button', 'Remove Tamil');
  expect(d.queryByText('No one fits all of this yet')).toBeNull();
  await click(d, 'button', 'Show 1 therapist');
  await gone();
  expect(applied()).toEqual({ expertise: ['stress-management'], price: ['under-1000'] });
});

test('the rail moves with the arrow keys', async () => {
  render(<Harness />);
  const d = within(await open());
  d.getByRole('tab', { name: 'Therapist type' }).focus();
  await userEvent.keyboard('{ArrowDown}');
  expect(d.getByRole('tab', { name: 'Conditions' })).toHaveFocus();
  await userEvent.keyboard('{End}');
  expect(d.getByRole('tab', { name: 'Price' })).toHaveAttribute('aria-selected', 'true');
});

test('showLabel: one, many, and a count the page does not know', () => {
  expect([showLabel(1), showLabel(12), showLabel(0), showLabel(null)]).toEqual(['Show 1 therapist', 'Show 12 therapists', 'Show therapists', 'Show therapists']);
});
