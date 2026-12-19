/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { useState } from 'react';
import { Sheet, sheetManager } from '@/components/primitives/Sheet';
import { holdOverlay, resetOverlays, useOverlayHold } from '@/lib/openOverlays';
import { WhatsAppButton } from '../WhatsAppButton';

// Story 2.1, requirement 6, D10.2 and D11.4: the floating contact button (a
// phone that opens Call us, WhatsApp us and Email us circles over a soft grey
// rise; open/close, aria, Escape, outside tap) and contact_clicked tracking;
// hidden while any sheet or dialog is open, back when it closes.

const mockTrack = jest.fn();
jest.mock('../../../analytics', () => ({ track: (...a) => mockTrack(...a) }));

afterEach(() => {
  sheetManager.closeAll();
  resetOverlays();
});

const button = () => screen.queryByRole('button', { name: /contact options/i });
const pill = (name) => screen.queryByRole('link', { name });
const WA = `https://wa.me/918606040400?text=${encodeURIComponent("Hi Koott, I'd like to know more about your services.")}`;

describe('WhatsAppButton (contact button, D10.2 / D11.4)', () => {
  test('closed: one named button, aria-expanded false, controls the hidden pills', () => {
    render(<WhatsAppButton />);
    const b = button();
    expect(b).toHaveAccessibleName('Contact options');
    expect(b).toHaveAttribute('aria-expanded', 'false');
    const list = document.getElementById(b.getAttribute('aria-controls'));
    expect(list).toBeInTheDocument();
    expect(list).toHaveAttribute('aria-hidden', 'true');
    expect(list).toHaveAttribute('inert');
    expect(pill('Call us')).toBeNull();
    expect(pill('WhatsApp us')).toBeNull();
    expect(pill('Email us')).toBeNull();
    expect(document.querySelector('[data-contact-scrim]')).not.toHaveAttribute('data-open');
  });

  test('tap opens Call us, WhatsApp us and Email us over the scrim, the button becomes Close, focus on the first', async () => {
    render(<WhatsAppButton />);
    await userEvent.click(button());
    const b = button();
    expect(b).toHaveAccessibleName('Close contact options');
    expect(b).toHaveAttribute('aria-expanded', 'true');
    expect(document.querySelector('[data-whatsapp-button]')).toHaveAttribute('data-open');
    expect(document.querySelector('[data-contact-scrim]')).toHaveAttribute('data-open');
    expect(pill('Call us')).toHaveAttribute('href', 'tel:+918606040400');
    expect(pill('Email us')).toHaveAttribute('href', 'mailto:care@koott.in');
    const wa = pill('WhatsApp us');
    expect(wa).toHaveAttribute('href', WA);
    expect(wa).toHaveAttribute('target', '_blank');
    expect(wa).toHaveAttribute('rel', 'noopener noreferrer');
    expect(pill('Call us')).toHaveFocus();
    await userEvent.click(b);
    expect(button()).toHaveAttribute('aria-expanded', 'false');
    expect(pill('Call us')).toBeNull();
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
    await userEvent.pointer({ keys: '[MouseLeft]', target: document.querySelector('ul') });
    expect(button()).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(screen.getByText('Outside'));
    expect(button()).toHaveAttribute('aria-expanded', 'false');
  });

  test('a tap on the grey scrim closes', async () => {
    render(<WhatsAppButton />);
    await userEvent.click(button());
    await userEvent.pointer({ keys: '[MouseLeft]', target: document.querySelector('[data-contact-scrim]') });
    expect(button()).toHaveAttribute('aria-expanded', 'false');
  });

  test('choosing one tracks it and closes', async () => {
    render(<WhatsAppButton />);
    for (const [name, method] of [['WhatsApp us', 'whatsapp'], ['Call us', 'phone'], ['Email us', 'email']]) {
      await userEvent.click(button());
      pill(name).addEventListener('click', (e) => e.preventDefault());
      await userEvent.click(pill(name));
      expect(mockTrack).toHaveBeenCalledWith('contact_clicked', { method });
      expect(button()).toHaveAttribute('aria-expanded', 'false');
    }
  });

  test('a sheet opening over it closes the circles', async () => {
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
