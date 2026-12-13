/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StepHeader } from '../StepHeader';

// Story 3.3, requirement 2: the round back button and the therapist pill, with an
// optional "Step n of N" label that Booking leaves off.

describe('StepHeader', () => {
  test('Back, and the name in the pill', async () => {
    const back = jest.fn();
    render(<StepHeader onBack={back} name="Meera Nair" photo="/m.jpg" />);
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(back).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Meera Nair')).toBeInTheDocument();
    expect(document.querySelector('img')).toHaveAttribute('src', '/m.jpg');
  });

  test('initials when there is no photo', () => {
    render(<StepHeader onBack={() => {}} name="Meera Nair" />);
    expect(screen.getByText('MN')).toBeInTheDocument();
  });

  test('no step label unless both numbers are given', () => {
    const { rerender } = render(<StepHeader onBack={() => {}} name="Meera Nair" />);
    expect(screen.queryByText(/Step/)).toBeNull();
    rerender(<StepHeader onBack={() => {}} name="Meera Nair" step={2} steps={5} />);
    expect(screen.getByText('Step 2 of 5')).toBeInTheDocument();
  });

  test('back only, with another name for the button', () => {
    render(<StepHeader onBack={() => {}} backLabel="Close" />);
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(document.querySelector('[data-step-header] img')).toBeNull();
  });
});
