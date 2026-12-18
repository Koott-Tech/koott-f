/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import SitePageEditor, { SITE_PAGES } from '../staff/SitePageEditor';

// Story 8.1, requirement 6: "Pages → Pricing" edits the intro and the fine
// print only. In place of the old Plans section one line says where plans are
// edited ("Plans are edited in Plans.", a link to /admin/plans for admins and
// superadmins, who may open it); the preview draws the plans the site shows
// (GET /api/plans); a `plans` list the old editor stored stays in the database:
// every save sends it back as it was.

const mockAnswer = jest.fn();
jest.mock('../../lib/api/staff', () => ({ cmsPagesApi: { answer: (...a) => mockAnswer(...a) } }));
const mockPlans = jest.fn();
jest.mock('../../lib/api/useApi', () => ({ useApi: (fn) => mockPlans(fn) }));
let mockRole = 'admin';
jest.mock('../../contexts/AuthContext', () => ({ useOptionalAuth: () => ({ user: { role: mockRole } }) }));
jest.mock('../KoottHome', () => () => null);
jest.mock('../features/about', () => ({ AboutPage: () => null }));
jest.mock('../features/faq', () => ({ FaqPage: () => null }));
jest.mock('../features/pricing', () => ({
  Pricing: function Pricing({ intro, plans, fine }) {
    return <div data-testid="preview">{intro?.title} | {(plans || []).map((p) => p.name).join(', ')} | {fine}</div>;
  },
}));

const OLD_STORED = {
  intro: { title: 'Stored title', lead: 'Stored lead' },
  plans: [{ id: 'old', name: 'A plan the old editor stored', price: 1 }],
  fine: 'Stored fine print.',
};

beforeEach(() => {
  mockRole = 'admin';
  mockAnswer.mockReset();
  mockAnswer.mockImplementation(async (path, { method = 'GET' } = {}) => ({
    ok: true,
    json: async () => (method === 'GET'
      ? { data: { draft: null, published: OLD_STORED, hasDraft: false, draftUpdatedBy: null, publishedAt: null } }
      : { success: true, data: {} }),
  }));
  mockPlans.mockReset();
  mockPlans.mockReturnValue({ data: { success: true, data: { ready: true, plans: [{ slug: 'single-session', name: 'Single Session' }, { slug: 'wellbeing', name: 'Wellbeing' }] } } });
});

test('the Pricing editor has the intro and the fine print only', () => {
  expect(SITE_PAGES.pricing.sections.map((s) => s.key)).toEqual(['intro', 'fine']);
  expect(SITE_PAGES.pricing.defaults).not.toHaveProperty('plans');
});

test('one line says plans are edited in Plans, a link to /admin/plans for admins', async () => {
  render(<SitePageEditor pageId="pricing" />);
  expect(await screen.findByRole('link', { name: 'Plans are edited in Plans.' })).toHaveAttribute('href', '/admin/plans');
  expect(screen.queryByText('Plans', { selector: 'summary' })).toBeNull();
});

test('marketing reads the same line with no link (it may not open /admin/plans)', async () => {
  mockRole = 'marketing';
  render(<SitePageEditor pageId="pricing" />);
  expect(await screen.findByText('Plans are edited in Plans.')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Plans are edited in Plans.' })).toBeNull();
});

test('the preview shows the site\'s plans (GET /api/plans) with the edited words, never the stored list', async () => {
  render(<SitePageEditor pageId="pricing" />);
  expect(await screen.findByTestId('preview')).toHaveTextContent('Stored title | Single Session, Wellbeing | Stored fine print.');
  expect(mockPlans.mock.calls[0][0].path).toBe('/plans');
  expect(screen.queryByText(/A plan the old editor stored/)).toBeNull();
});

test('a save sends the stored plans list back unchanged with the edited intro and fine print', async () => {
  render(<SitePageEditor pageId="pricing" />);
  await screen.findByTestId('preview');
  fireEvent.click(screen.getByText('Fine print', { selector: 'summary' }));
  fireEvent.change(screen.getByDisplayValue('Stored fine print.'), { target: { value: 'New fine print.' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save draft' })); });
  const put = mockAnswer.mock.calls.find(([, o]) => o?.method === 'PUT');
  expect(put[0]).toBe('/site_pricing/content');
  expect(put[1].body.data).toEqual({ plans: OLD_STORED.plans, intro: OLD_STORED.intro, fine: 'New fine print.' });
});
