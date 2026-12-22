/** @jest-environment node */
// Story 5.5, criterion 3: a failed or short finance read is an error, never a smaller list.
import { financeApi } from '@/lib/api/staff';
import { loadAllPages } from '@/lib/loadAllPages';

const answer = (status, body) => ({
  ok: status < 400, status, headers: new Headers(), text: async () => JSON.stringify(body), json: async () => body,
});
const urls = () => global.fetch.mock.calls.map(([u]) => String(u).replace(/^.*\/api/, ''));

describe('finance reads', () => {
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['getIncome'], ['getSessions'], ['getPendingPayouts'], ['getDoctorPayouts'], ['getClients'], ['getExpenses'], ['getCommissions'], ['getTds'],
  ])('%s throws on a 200 without success: true', async (name) => {
    global.fetch = jest.fn(async () => answer(200, { success: false, message: 'Internal server error while fetching' }));
    await expect(financeApi[name]({})).rejects.toMatchObject({ message: 'Internal server error while fetching' });
    global.fetch = jest.fn(async () => answer(200, {}));
    await expect(financeApi[name]({})).rejects.toThrow('could not be loaded');
  });

  it('client search sends search=, also when nothing is typed', async () => {
    global.fetch = jest.fn(async () => answer(200, { success: true, data: { clients: [] } }));
    await financeApi.getClients({ search: 'zoya tho' });
    await financeApi.getClients({ search: '' });
    await financeApi.getClients();
    expect(urls()).toEqual(['/finance/clients?search=zoya+tho', '/finance/clients?search=', '/finance/clients']);
  });

  it('a fresh read never joins one that is already on its way', async () => {
    global.fetch = jest.fn(async () => answer(200, { success: true, data: { payouts: [] } }));
    await Promise.all([financeApi.getPendingPayouts({ month: 12 }), financeApi.getPendingPayouts({ month: 12 }, { fresh: true })]);
    expect(urls()).toHaveLength(2);
  });
});

describe('loadAllPages', () => {
  const rowsOf = (d) => d.sessions;
  const list = Array.from({ length: 1400 }, (_, i) => ({ id: `s${i}` }));
  const serve = (page, limit) => ({
    success: true,
    data: { sessions: list.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: list.length, totalPages: Math.ceil(list.length / limit) } },
  });

  it('reads 1,400 sessions as 1,400', async () => {
    const get = jest.fn(async (p, l) => serve(p, l));
    await expect(loadAllPages(get, { rowsOf })).resolves.toHaveLength(1400);
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('follows a server that gives smaller pages than asked', async () => {
    await expect(loadAllPages(async (p) => serve(p, 100), { rowsOf })).resolves.toHaveLength(1400);
  });

  it('throws when any page fails or rows are missing', async () => {
    await expect(loadAllPages(async (p, l) => { if (p === 2) throw new Error('down'); return serve(p, l); }, { rowsOf })).rejects.toThrow('down');
    await expect(loadAllPages(async (p, l) => (p === 2 ? { success: false, message: 'no' } : serve(p, l)), { rowsOf })).rejects.toThrow('no');
    await expect(loadAllPages(async () => ({ success: true, data: { sessions: list.slice(0, 10), pagination: { total: 1400, totalPages: 1 } } }), { rowsOf })).rejects.toThrow('10 of 1400');
  });

  it('keeps a list that has no pagination', async () => {
    await expect(loadAllPages(async () => ({ success: true, data: { sessions: [{ id: 1 }, { id: 1 }] } }), { rowsOf })).resolves.toHaveLength(1);
  });
});
