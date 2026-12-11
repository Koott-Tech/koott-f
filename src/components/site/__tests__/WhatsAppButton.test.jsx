/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { useState } from 'react';
import { Sheet, sheetManager } from '@/components/primitives/Sheet';
import { holdOverlay, resetOverlays, useOverlayHold } from '@/lib/openOverlays';
import { WhatsAppButton } from '../WhatsAppButton';

// Story 2.1, requirement 6: one named button, the live tooltip, whatsappUrl()
// with today's prefilled text and contact_clicked tracking; hidden while any
// sheet or dialog is open, back when it closes.

const mockTrack = jest.fn();
jest.mock('../../../analytics', () => ({ track: (...a) => mockTrack(...a) }));

afterEach(() => {
  sheetManager.closeAll();
  resetOverlays();
});

const button = () => screen.queryByRole('link', { name: 'Chat with us on WhatsApp' });

describe('WhatsAppButton', () => {
  test('named, with the live tooltip and the prefilled WhatsApp link', () => {
    render(<WhatsAppButton />);
    const a = button();
    expect(a).toHaveAttribute('href', `https://wa.me/918606040400?text=${encodeURIComponent("Hi Koott, I'd like to know more about your services.")}`);
    expect(a).toHaveAttribute('target', '_blank');
    expect(a).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByRole('tooltip')).toHaveTextContent('Chat with us');
    expect(a).toHaveAccessibleDescription('Chat with us');
  });

  test("keeps today's contact_clicked tracking", async () => {
    render(<WhatsAppButton />);
    button().addEventListener('click', (e) => e.preventDefault());
    await userEvent.click(button());
    expect(mockTrack).toHaveBeenCalledWith('contact_clicked', { method: 'whatsapp' });
  });

  test('hidden while any overlay holds a place, back when it closes', () => {
    render(<WhatsAppButton />);
    const root = document.querySelector('[data-whatsapp-button]');
    expect(root).not.toHaveAttribute('data-hidden');
    let release;
    act(() => { release = holdOverlay('test'); });
    expect(root).toHaveAttribute('data-hidden');
    expect(root).toHaveAttribute('aria-hidden', 'true');
    expect(button()).toBeNull(); // out of the accessibility tree
    act(() => release());
    expect(root).not.toHaveAttribute('data-hidden');
  });

  test('hidden while a Sheet is open', async () => {
    function WithSheet() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>Open</button>
          <Sheet title="A sheet" isOpen={open} onOpenChange={setOpen}><span>Body</span></Sheet>
          <WhatsAppButton />
        </>
      );
    }
    render(<WithSheet />);
    const root = document.querySelector('[data-whatsapp-button]');
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(root).toHaveAttribute('data-hidden');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(root).not.toHaveAttribute('data-hidden'));
  });

  test('hidden while a dialog that joins the store is open (as AuthModal does)', () => {
    function Dialog({ open }) {
      useOverlayHold(open);
      return null;
    }
    const { rerender } = render(<><Dialog open={false} /><WhatsAppButton /></>);
    const root = document.querySelector('[data-whatsapp-button]');
    expect(root).not.toHaveAttribute('data-hidden');
    rerender(<><Dialog open /><WhatsAppButton /></>);
    expect(root).toHaveAttribute('data-hidden');
    rerender(<><Dialog open={false} /><WhatsAppButton /></>);
    expect(root).not.toHaveAttribute('data-hidden');
  });

  test('the server HTML always has the button', () => {
    const release = holdOverlay('server');
    const html = renderToString(<WhatsAppButton />);
    release();
    expect(html).toContain('Chat with us on WhatsApp');
    expect(html).not.toContain('data-hidden');
  });
});
