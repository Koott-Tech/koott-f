/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Button } from '../Button';
import { Sheet, SheetTrigger, sheetManager } from '../Sheet';

// Story 1.4: the one Sheet. Focus in, Tab trapped, Esc / veil / grip close,
// focus returns, and opening a second sheet closes the first (EX-5).

afterEach(() => sheetManager.closeAll());

describe('Sheet', () => {
  // A sheet that opens another keeps both at the same level (siblings): the
  // second replaces the first, so it cannot live inside it.
  function TwoSheets() {
    const [second, setSecond] = useState(false);
    return (
      <>
        <button type="button">Before</button>
        <SheetTrigger>
          <Button>Open the sheet</Button>
          <Sheet title="First sheet">
            <p>First body</p>
            <label>First field <input /></label>
            <Button onPress={() => setSecond(true)}>Open a second sheet</Button>
          </Sheet>
        </SheetTrigger>
        <Sheet title="Second sheet" isOpen={second} onOpenChange={setSecond}>
          <label>Second field <input /></label>
        </Sheet>
      </>
    );
  }

  test('focus moves in, Tab stays inside, Esc closes and focus returns to the opener', async () => {
    render(<TwoSheets />);
    const opener = screen.getByRole('button', { name: 'Open the sheet' });
    await userEvent.click(opener);
    const dialog = await screen.findByRole('dialog', { name: 'First sheet' });
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    for (let i = 0; i < 6; i += 1) {
      await userEvent.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(opener).toHaveFocus());
  });

  test('a tap on the veil closes it; the close button closes it', async () => {
    render(<TwoSheets />);
    const opener = screen.getByRole('button', { name: 'Open the sheet' });
    await userEvent.click(opener);
    const dialog = await screen.findByRole('dialog', { name: 'First sheet' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await userEvent.click(opener);
    await screen.findByRole('dialog', { name: 'First sheet' });
    const veil = document.querySelector('[data-k-sheet]').parentElement;
    fireEvent.pointerDown(veil, { button: 0, pointerId: 1 });
    fireEvent.pointerUp(veil, { button: 0, pointerId: 1 });
    fireEvent.mouseDown(veil);
    fireEvent.mouseUp(veil);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  test('dragging the grip down closes it; a short drag springs back', async () => {
    // jsdom has no PointerEvent; a MouseEvent carries clientY the same way.
    window.PointerEvent = class extends MouseEvent {
      constructor(type, init = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 1;
      }
    };
    render(<TwoSheets />);
    await userEvent.click(screen.getByRole('button', { name: 'Open the sheet' }));
    await screen.findByRole('dialog', { name: 'First sheet' });
    const grip = screen.getByTestId('sheet-grip');
    const panel = document.querySelector('[data-k-sheet]');
    fireEvent.pointerDown(grip, { button: 0, clientY: 100 });
    fireEvent.pointerMove(grip, { clientY: 115 });
    expect(panel.style.transform).toBe('translateY(15px)');
    fireEvent.pointerUp(grip, { clientY: 115 });
    expect(panel.style.transform).toBe('');
    expect(screen.getByRole('dialog', { name: 'First sheet' })).toBeInTheDocument();
    fireEvent.pointerDown(grip, { button: 0, clientY: 100 });
    fireEvent.pointerMove(grip, { clientY: 260 });
    fireEvent.pointerUp(grip, { clientY: 260 });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    delete window.PointerEvent;
  });

  test('opening a second sheet closes the first (EX-5); closing it returns focus to the first opener', async () => {
    render(<TwoSheets />);
    const opener = screen.getByRole('button', { name: 'Open the sheet' });
    await userEvent.click(opener);
    const first = await screen.findByRole('dialog', { name: 'First sheet' });
    await userEvent.click(within(first).getByRole('button', { name: 'Open a second sheet' }));
    await screen.findByRole('dialog', { name: 'Second sheet' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'First sheet' })).toBeNull());
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(opener).toHaveFocus());
  });

  test('two separate sheets never stack', async () => {
    function Pair() {
      const [a, setA] = useState(true);
      const [b, setB] = useState(false);
      return (
        <>
          <Sheet title="A" isOpen={a} onOpenChange={setA}><p>A</p></Sheet>
          <Sheet title="B" isOpen={b} onOpenChange={setB}><p>B</p></Sheet>
          <span data-testid="b-open" onClick={() => setB(true)} />
          <span data-testid="state">{`${a}-${b}`}</span>
        </>
      );
    }
    render(<Pair />);
    await screen.findByRole('dialog', { name: 'A' });
    act(() => screen.getByTestId('b-open').click());
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('false-true'));
    expect(sheetManager.openId()).not.toBeNull();
  });
});

