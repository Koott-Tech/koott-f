/** @jest-environment jsdom */
/** The root ErrorBoundary stays and reports through lib/observability (story 13.3). */
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { captureException } from '@/lib/observability';
import ErrorBoundary from '@/components/ErrorBoundary';

jest.mock('../../lib/observability', () => ({ captureException: jest.fn() }));

function Boom() {
  throw new Error('header broke');
}

test('a render error is reported once and the existing fallback shows', () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  render(<ErrorBoundary><Boom /></ErrorBoundary>);
  expect(screen.getByText('Something went wrong')).toBeInTheDocument();
  expect(captureException).toHaveBeenCalledTimes(1);
  expect(captureException.mock.calls[0][0]).toEqual(expect.objectContaining({ message: 'header broke' }));
  console.error.mockRestore();
});
