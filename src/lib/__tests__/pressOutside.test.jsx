/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Drawer } from '@/components/board/base/drawer/drawer';
import { Modal } from '@/components/board/base/modal/modal';
import { Sheet } from '@/components/primitives/Sheet';
import { LAYER } from '../pressOutside';

// A press on a list or window that lies over a sheet, a staff window or a drawer never
// closes the one below, also when react-aria no longer counts it as open.

const KINDS = {
  Sheet: (props) => <Sheet title="Below" {...props}>Text</Sheet>,
  Modal: (props) => <Modal aria-label="Below" {...props}>Text</Modal>,
  Drawer: (props) => <Drawer aria-label="Below" {...props}>Text</Drawer>,
};

describe.each(Object.entries(KINDS))('%s', (_, Kind) => {
  let onOpenChange;
  beforeEach(() => {
    onOpenChange = jest.fn();
    render(
      <>
        <Kind isOpen onOpenChange={onOpenChange} />
        <div data-trigger="Select"><div>In a menu</div></div>
        <div {...LAYER}><div>In a sheet</div></div>
      </>,
    );
  });

  test.each(['In a menu', 'In a sheet'])('stays open: %s', async (name) => {
    await userEvent.click(screen.getByText(name));
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  test('its own veil closes it', async () => {
    await userEvent.click(screen.getByRole('dialog').closest('[data-layer]'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
