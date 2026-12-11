/** @jest-environment jsdom */
/**
 * ErrorBoundary reports through lib/observability (story 13.3). The root layout no
 * longer renders it (story 2.1, requirement 16: segment error.js files and
 * global-error.js cover the frame and the providers; see
 * components/site/__tests__/frameErrors.test.jsx). Unused; it stays for E14 to delete.
 */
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
