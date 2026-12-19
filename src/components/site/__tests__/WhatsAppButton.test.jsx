/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { useState } from 'react';
import { Sheet, sheetManager } from '@/components/primitives/Sheet';
import { holdOverlay, resetOverlays, useOverlayHold } from '@/lib/openOverlays';
import { WhatsAppButton } from '../WhatsAppButton';

// Story 2.1, requirement 6 and D10.2: the floating contact speed-dial (Call and
// WhatsApp pills; open/close, aria, Escape, outside tap) and contact_clicked
// tracking; hidden while any sheet or dialog is open, back when it closes.

const mockTrack = jest.fn();
jest.mock('../../../analytics', () => ({ track: (...a) => mockTrack(...a) }));

afterEach(() => {
  sheetManager.closeAll();
  resetOverlays();
});

const button = () => screen.queryByRole('button', { name: /contact options/i });
const pill = (name) => screen.queryByRole('link', { name });
const WA = `https://wa.me/918606040400?text=${encodeURIComponent("Hi Koott, I'd like to know more about your services.")}`;

describe('WhatsAppButton (speed-dial, D10.2)', () => {
  test('closed: one named button, aria-expanded false, controls the hidden pills', () => {
    render(<WhatsAppButton />);
    const b = button();
    expect(b).toHaveAccessibleName('Contact options');
    expect(b).toHaveAttribute('aria-expanded', 'false');
    const list = document.getElementById(b.getAttribute('aria-controls'));
    expect(list).toBeInTheDocument();
    expect(list).toHaveAttribute('aria-hidden', 'true');
    expect(list).toHaveAttribute('inert');
    expect(pill('Call')).toBeNull();
    expect(pill('WhatsApp')).toBeNull();
  });

  test('tap opens the Call and WhatsApp pills, the button becomes Close, focus on the first pill', async () => {
    render(<WhatsAppButton />);
    await userEvent.click(button());
    const b = button();
    expect(b).toHaveAccessibleName('Close contact options');
    expect(b).toHaveAttribute('aria-expanded', 'true');
    expect(document.querySelector('[data-whatsapp-button]')).toHaveAttribute('data-open');
    expect(pill('Call')).toHaveAttribute('href', 'tel:+918606040400');
    const wa = pill('WhatsApp');
    expect(wa).toHaveAttribute('href', WA);
    expect(wa).toHaveAttribute('target', '_blank');
    expect(wa).toHaveAttribute('rel', 'noopener noreferrer');
    expect(pill('Call')).toHaveFocus();
    await userEvent.click(b);
    expect(button()).toHaveAttribute('aria-expanded', 'false');
    expect(pill('Call')).toBeNull();
  });

  test('Escape closes and gives focus back to the button', async () => {
    render(<WhatsAppButton />);
    await userEvent.click(button());
    await userEvent.keyboard('{Escape}');
    expect(button()).toHaveAttribute('aria-expanded', 'false');
    expect(button()).toHaveFocus();
  });

  test('a tap outside closes; a tap inside does not', async () => {
    render(<><p>Outside</p><WhatsAppButton /></>);
    await userEvent.click(button());
    pill('Call').addEventListener('click', (e) => e.preventDefault());
    await userEvent.pointer({ keys: '[MouseLeft]', target: document.querySelector('ul') });
    expect(button()).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(screen.getByText('Outside'));
    expect(button()).toHaveAttribute('aria-expanded', 'false');
  });

  test('choosing a pill tracks it and closes', async () => {
    render(<WhatsAppButton />);
    await userEvent.click(button());
    pill('WhatsApp').addEventListener('click', (e) => e.preventDefault());
    await userEvent.click(pill('WhatsApp'));
    expect(mockTrack).toHaveBeenCalledWith('contact_clicked', { method: 'whatsapp' });
    expect(button()).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(button());
    pill('Call').addEventListener('click', (e) => e.preventDefault());
    await userEvent.click(pill('Call'));
    expect(mockTrack).toHaveBeenCalledWith('contact_clicked', { method: 'phone' });
    expect(button()).toHaveAttribute('aria-expanded', 'false');
  });

  test('a sheet opening over it closes the pills', async () => {
    render(<WhatsAppButton />);
    await userEvent.click(button());
    let release;
    act(() => { release = holdOverlay('test'); });
    act(() => release());
    expect(button()).toHaveAttribute('aria-expanded', 'false');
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
    expect(html).toContain('Contact options');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('data-hidden');
  });
});
