/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import KitPage from '../KitPage';
import { metadata } from '../page';

// Story 2.1: the site frame's parts use the app router (Back, Log out).
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  usePathname: () => '/kit',
}));

// Story 1.3: the kit page shows every part, and its StateBlock demo is wired to
// a fake loader that Try again runs again in place. Story 1.4: the form half,
// the sample form's error pattern, the sample sheet and the FAQ.

// Story 3.1: the reference composites play voice notes (jsdom has no media playback).
beforeAll(() => {
  window.HTMLMediaElement.prototype.pause = () => {};
  window.HTMLMediaElement.prototype.load = () => {};
});

// Each test renders the whole kit (every shared part), about 1-2 s alone; in a full
// parallel run it passed Jest's 5 s default now and then. A slow render, not a hang.
jest.setTimeout(30000);

describe('kit page', () => {
  test('is noindex and has no canonical', () => {
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
    expect(metadata.alternates).toBeUndefined();
  });

  test('shows every part', () => {
    render(<KitPage />);
    for (const name of ['Button', 'IconButton', 'Icon', 'Chip and ChipGroup', 'StatusPill', 'Avatar', 'Stars', 'Tabs', 'Segmented', 'Skeleton', 'Spinner', 'Toast', 'StateBlock', 'Input', 'TextArea', 'OtpField', 'PhoneField', 'Select', 'Checkbox, Radio and Switch', 'OptionCard and OptionGroup', 'Sample form', 'Sheet', 'Accordion', 'SiteHeader', 'SiteMenu', 'BackBar', 'WhatsAppButton', 'SiteFooter', 'PageShell', 'TherapistCard', 'VoiceRing', 'AvailabilityLine']) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
    }
    for (const kind of ['Primary', 'Secondary', 'Quiet', 'Ghost', 'Danger', 'Book']) {
      expect(screen.getByRole('heading', { level: 3, name: kind })).toBeInTheDocument();
    }
    // Every button has a name (IconButton refuses to render without one).
    for (const b of screen.getAllByRole('button')) expect(b).toHaveAccessibleName();
  });

  test('the StateBlock demo: switch between the four states; Try again re-runs the loader', async () => {
    render(<KitPage />);
    const demo = screen.getByTestId('state-demo');
    const switcher = screen.getByRole('radiogroup', { name: 'Fake loader answers with' });
    await waitFor(() => expect(demo).toHaveAttribute('data-state', 'ready'));
    expect(within(demo).getByRole('list', { name: 'Sessions' })).toBeInTheDocument();

    await userEvent.click(within(switcher).getByRole('radio', { name: 'Empty' }));
    await waitFor(() => expect(demo).toHaveAttribute('data-state', 'empty'));
    expect(within(demo).getByText('No sessions yet.')).toBeInTheDocument();

    await userEvent.click(within(switcher).getByRole('radio', { name: 'Loading' }));
    expect(demo).toHaveAttribute('data-state', 'loading');
    expect(demo.querySelector('[aria-busy="true"]')).not.toBeNull();

    await userEvent.click(within(switcher).getByRole('radio', { name: 'Error' }));
    await waitFor(() => expect(demo).toHaveAttribute('data-state', 'error'));
    const runs = screen.getByTestId('loader-runs').textContent;
    await userEvent.click(within(demo).getByRole('button', { name: 'Try again' }));
    expect(screen.getByTestId('loader-runs').textContent).not.toBe(runs);
    expect(demo).toHaveAttribute('data-state', 'loading');
    await waitFor(() => expect(demo).toHaveAttribute('data-state', 'error'));
  });

  test('every form part shows rest, focus, filled, error and disabled', () => {
    render(<KitPage />);
    for (const id of ['input-states', 'text-area-states', 'otp-states', 'phone-states', 'select-states']) {
      const cells = [...screen.getByTestId(id).querySelectorAll('[data-state]')].map((c) => c.dataset.state);
      expect(cells).toEqual(['rest', 'focus', 'filled', 'error', 'disabled']);
    }
  });

  test('sample form: Continue is enabled; a tap on an empty phone shows the linked error and focuses the field', async () => {
    render(<KitPage />);
    const form = screen.getByTestId('sample-form');
    const continueButton = within(form).getByRole('button', { name: 'Continue' });
    expect(continueButton).toBeEnabled();
    await userEvent.click(continueButton);
    const number = within(form).getByRole('textbox', { name: 'Mobile number' });
    const error = within(form).getByText('Enter a 10-digit mobile number.');
    expect(number).toHaveAttribute('aria-invalid', 'true');
    expect(number.getAttribute('aria-describedby')).toContain(error.closest('[id]').id);
    await waitFor(() => expect(number).toHaveFocus());
  });

  test('sample sheet: the second sheet replaces the first', async () => {
    render(<KitPage />);
    await userEvent.click(screen.getByTestId('open-sheet'));
    const first = await screen.findByRole('dialog', { name: 'Log in to book' });
    await userEvent.click(within(first).getByRole('button', { name: 'Open a second sheet' }));
    await screen.findByRole('dialog', { name: 'Move your session' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Log in to book' })).toBeNull());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.getByTestId('open-sheet')).toHaveFocus());
  });

  test('FAQ: four questions, two open at once', async () => {
    render(<KitPage />);
    const faq = screen.getByTestId('faq');
    const questions = within(faq).getAllByRole('button');
    expect(questions).toHaveLength(4);
    await userEvent.click(questions[0]);
    await userEvent.click(questions[1]);
    expect(questions[0]).toHaveAttribute('aria-expanded', 'true');
    expect(questions[1]).toHaveAttribute('aria-expanded', 'true');
  });
});
