/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { sheetManager, useModalDialog } from '../Sheet';
import { anyOverlayOpen, resetOverlays } from '@/lib/openOverlays';

// Story 3.11: the dialog behaviour the self-drawn sheets share (FollowUpSheet,
// ConcernSheet, StoryViewer, SessionNote, SlotUnavailablePopup, AuthModal's panel).

afterEach(() => {
  sheetManager.closeAll();
  resetOverlays();
});

function Box({ onClose, autoFocus, escape }) {
  const ref = useRef(null);
  useModalDialog(ref, { onClose, autoFocus, escape });
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label="A box" tabIndex={-1}>
      <button type="button">First</button>
      <input aria-label="Middle" />
      <button type="button" tabIndex={-1}>Not a stop</button>
      <button type="button">Last</button>
    </div>
  );
}

function Page({ autoFocus, escape }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Open</button>
      <a href="#behind">Behind</a>
      {open && <Box onClose={() => setOpen(false)} autoFocus={autoFocus} escape={escape} />}
    </>
  );
}

describe('useModalDialog', () => {
  test('focus moves in, Tab and Shift+Tab stay inside, Esc closes and focus returns to the opener', async () => {
    render(<Page />);
    const opener = screen.getByRole('button', { name: 'Open' });
    await userEvent.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'A box' });
    expect(dialog).toHaveFocus();

    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'First' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('textbox', { name: 'Middle' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Last' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'First' })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Last' })).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
  });

  test('the page behind is hidden from screen readers while it is open, and comes back', async () => {
    render(<Page />);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    // Outside the dialog: aria-hidden, so the role queries no longer find it.
    expect(screen.queryByRole('link', { name: 'Behind' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'A box' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('link', { name: 'Behind' })).toBeInTheDocument();
  });

  test('focus that wanders out is brought back in', async () => {
    render(<Page />);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    act(() => { document.querySelector('a[href="#behind"]').focus(); });
    expect(screen.getByRole('dialog', { name: 'A box' }).contains(document.activeElement)).toBe(true);
  });

  test('it is the one open overlay: the WhatsApp hold and sheetManager (EX-5)', async () => {
    render(<Page />);
    expect(anyOverlayOpen()).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(anyOverlayOpen()).toBe(true);
    expect(sheetManager.openId()).not.toBeNull();
    // Another sheet opening closes it.
    act(() => { sheetManager.open('another', () => {}); });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(anyOverlayOpen()).toBe(false);
  });

  test('autoFocus: false leaves focus to the dialog; escape: false leaves Esc to it', async () => {
    render(<Page autoFocus={false} escape={false} />);
    const opener = screen.getByRole('button', { name: 'Open' });
    await userEvent.click(opener);
    expect(opener).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: 'A box' })).toBeInTheDocument();
  });
});
