/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import KitPage from '../KitPage';
import { metadata } from '../page';

// Story 1.3: the kit page shows every part, and its StateBlock demo is wired to
// a fake loader that Try again runs again in place.

describe('kit page', () => {
  test('is noindex and has no canonical', () => {
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
    expect(metadata.alternates).toBeUndefined();
  });

  test('shows every part', () => {
    render(<KitPage />);
    for (const name of ['Button', 'IconButton', 'Icon', 'Chip and ChipGroup', 'StatusPill', 'Avatar', 'Stars', 'Tabs', 'Segmented', 'Skeleton', 'Spinner', 'Toast', 'StateBlock']) {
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
});
