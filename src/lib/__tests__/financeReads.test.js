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

it('a failed search writes the address without what was searched for', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  global.fetch = jest.fn(async () => { throw new TypeError('Failed to fetch'); });
  await expect(financeApi.getClients({ search: 'zoya@example.test' })).rejects.toThrow('Unable to connect');
  global.fetch = jest.fn(async () => answer(400, { success: false, message: 'no' }));
  await expect(financeApi.getClients({ search: 'zoya@example.test' })).rejects.toThrow('no');
  expect(JSON.stringify(log.mock.calls)).toContain('/finance/clients');
  expect(JSON.stringify(log.mock.calls)).not.toMatch(/zoya|search/);
  log.mockRestore();
}, 30000);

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

  it('a repeated row does not make up for a missing one: read once more, then an error', async () => {
    const short = (p, l) => { const res = serve(p, l); if (p === 2) res.data.sessions = [list[499], ...res.data.sessions.slice(1)]; return res; };
    let reads = 0;
    const once = jest.fn(async (p, l) => { if (p === 1) reads += 1; return reads === 1 ? short(p, l) : serve(p, l); });
    await expect(loadAllPages(once, { rowsOf })).resolves.toHaveLength(1400);
    expect(once).toHaveBeenCalledTimes(6);
    const always = jest.fn(async (p, l) => short(p, l));
    await expect(loadAllPages(always, { rowsOf })).rejects.toThrow('Only 1399 of 1400 rows could be loaded.');
    expect(always).toHaveBeenCalledTimes(6);
  });

  it('a list that shrank between two pages is read again: a row may have slipped past', async () => {
    let gone = false;
    const get = jest.fn(async (p, limit) => {
      const now = gone ? list.slice(1) : list;
      gone = true;
      return { success: true, data: { sessions: now.slice((p - 1) * limit, p * limit), pagination: { page: p, limit, total: now.length, totalPages: Math.ceil(now.length / limit) } } };
    });
    const rows = await loadAllPages(get, { rowsOf });
    expect(rows.map((r) => r.id)).toEqual(list.slice(1).map((r) => r.id)); // s500 among them
  });

  it('keeps a list that has no pagination', async () => {
    await expect(loadAllPages(async () => ({ success: true, data: { sessions: [{ id: 1 }, { id: 1 }] } }), { rowsOf })).resolves.toHaveLength(1);
  });
});
