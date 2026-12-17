/**
 * @jest-environment node
 *
 * Story 16.1, requirement 6: NotFoundOnServer throws Next's 404 while the server
 * renders (so a portal's unknown address answers 404 although AdminShell holds the
 * page back until sign-in is confirmed). In the browser it renders nothing: see
 * StaffNotFound.test.jsx and AdminShell.test.jsx.
 */
import { renderToString } from 'react-dom/server';
import { NotFoundOnServer } from '../StaffNotFound';

jest.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: null }) }));

test('on the server it is notFound()', () => {
  let thrown = null;
  try {
    renderToString(<NotFoundOnServer />);
  } catch (e) {
    thrown = e;
  }
  expect(thrown?.digest).toBe('NEXT_HTTP_ERROR_FALLBACK;404');
});
