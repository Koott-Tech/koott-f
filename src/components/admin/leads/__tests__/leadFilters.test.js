import { boardApiParams, boardStages, filterConfig, toApiParams, SCHEMA } from '../leadFilters';
import { joinIst, leadChips, splitIst } from '../leadFormat';
import { leadBody, leadFormValues, leadTaskBody, validateLead } from '../LeadForms';
import { inverseStagePatch, stagePatch } from '../useLeadActions';
import { makeFetchLeadPage, clearLeadsCache } from '../useLeadsData';
import { normalizeSchema, parseQuery, toParams } from '@/components/admin/kit';

jest.mock('../../../../lib/staffApi.js', () => ({
  leadsApi: { list: jest.fn() },
  tasksApi: { create: jest.fn(), people: jest.fn(async () => ({ people: [] })) },
}));
const { leadsApi } = jest.requireMock('../../../../lib/staffApi.js');

const fromUrl = (search) => toParams(parseQuery(new URLSearchParams(search), normalizeSchema(SCHEMA)), normalizeSchema(SCHEMA));

describe('URL filters → GET /api/leads params', () => {
  test('nothing set → no params', () => {
    expect(toApiParams(fromUrl(''))).toEqual({});
  });

  test('stage, source, mine, due and search', () => {
    expect(toApiParams(fromUrl('stage=contacted,new&source=booking&owner=me&due=1&q=%20asha%20'))).toEqual({
      stage: 'contacted,new',
      source: 'booking',
      owner: 'me',
      due: '1',
      q: 'asha',
    });
  });

  test('unknown values in the URL are dropped', () => {
    expect(toApiParams(fromUrl('stage=new,bogus&source=nope&owner=you&due=2'))).toEqual({ stage: 'new' });
  });
});

describe('board columns', () => {
  test('no stage filter: the open stages, or all five with closed shown', () => {
    expect(boardStages({})).toEqual(['new', 'contacted', 'follow_up']);
    expect(boardStages({}, true)).toEqual(['new', 'contacted', 'follow_up', 'converted', 'lost']);
  });

  test('a stage filter picks the columns, in pipeline order', () => {
    expect(boardStages({ stage: ['lost', 'new'] })).toEqual(['new', 'lost']);
  });

  test('the board asks the server for its columns only', () => {
    expect(boardApiParams({ q: 'x' })).toEqual({ q: 'x', stage: 'new,contacted,follow_up' });
    expect(boardApiParams({}, true)).toEqual({});
    expect(boardApiParams({ stage: ['lost'], owner: ['me'] })).toEqual({ stage: 'lost', owner: 'me' });
  });
});

test('filter panel: stage checkboxes, sources with their totals, Mine, Follow-up due', () => {
  const config = filterConfig({ counts: { bySource: { booking: 12 } } });
  expect(config.map((g) => [g.key, g.type])).toEqual([
    ['stage', 'checkboxes'],
    ['source', 'select'],
    ['owner', 'checkboxes'],
    ['due', 'checkboxes'],
  ]);
  expect(config[1].options.find((o) => o.value === 'booking').label).toBe('Booking form (12)');
  expect(config[1].options.find((o) => o.value === 'phone').label).toBe('Phone call');
});

test('the table fetches pages of 50 with the filters and reports the totals', async () => {
  clearLeadsCache();
  leadsApi.list.mockResolvedValue({ leads: [{ id: 'l1' }], counts: { byStage: { new: 3 }, bySource: {} } });
  const onCounts = jest.fn();
  const res = await makeFetchLeadPage(onCounts)({ page: 2, limit: 50, params: { stage: 'new' } });
  expect(leadsApi.list).toHaveBeenCalledWith({ stage: 'new', page: 2, limit: 50 });
  expect(res).toEqual({ rows: [{ id: 'l1' }], total: null });
  expect(onCounts).toHaveBeenCalledWith({ byStage: { new: 3 }, bySource: {} });
});

describe('stage changes and their undo', () => {
  test('Lost carries its reason', () => {
    expect(stagePatch('lost', 'Price')).toEqual({ stage: 'lost', lost_reason: 'Price' });
    expect(stagePatch('contacted', 'Price')).toEqual({ stage: 'contacted' });
  });

  test('the inverse puts back the stage and lost reason', () => {
    expect(inverseStagePatch({ stage: 'new' })).toEqual({ stage: 'new', lost_reason: null });
    expect(inverseStagePatch({ stage: 'lost', lost_reason: 'Price' })).toEqual({ stage: 'lost', lost_reason: 'Price' });
  });
});

describe('lead form', () => {
  const lead = { id: 'l1', name: 'Asha', phone: '+91999', email: '', notes: 'old', next_follow_up_at: '2026-12-08T04:30:00.000Z' };

  test('follow-up is shown and saved in India time', () => {
    expect(splitIst('2026-12-08T04:30:00.000Z')).toEqual({ date: '2026-12-08', time: '10:00' });
    expect(joinIst('2026-12-08', '10:00')).toBe('2026-12-08T04:30:00.000Z');
    expect(joinIst('2026-12-08', '')).toBe('2026-12-08T04:30:00.000Z');
    expect(joinIst('', '10:00')).toBeNull();
  });

  test('an edit sends only what changed', () => {
    const v = { ...leadFormValues(lead) };
    expect(leadBody(v, lead)).toEqual({});
    expect(leadBody({ ...v, notes: 'new', followTime: '11:30' }, lead)).toEqual({
      notes: 'new',
      next_follow_up_at: '2026-12-08T06:00:00.000Z',
    });
    expect(leadBody({ ...v, followDate: '' }, lead)).toEqual({ next_follow_up_at: null });
  });

  test('a new lead needs a name, phone or email', () => {
    expect(validateLead({ name: '', phone: '', email: '' }).name).toMatch(/name, phone or email/);
    expect(validateLead({ name: '', phone: '98', email: '' }).name).toBeNull();
    expect(validateLead({ name: 'A', phone: '', email: 'bad' }).email).toMatch(/valid email/);
  });

  test('a task about a lead links back to it', () => {
    expect(
      leadTaskBody({ title: ' Call back ', assignee: 'user:u9', deadline: '2026-12-09', priority: 'high', details: '' }, lead),
    ).toEqual({
      title: 'Call back',
      assignee_type: 'user',
      assignee_id: 'u9',
      deadline: '2026-12-09T12:30:00.000Z',
      deadline_has_time: false,
      priority: 'high',
      details: undefined,
      link_type: 'lead',
      link_id: 'l1',
      link_label: 'Asha',
    });
  });
});

test('card chips: the stage, then the warnings', () => {
  expect(leadChips({ stage: 'new', waitingTooLong: true, followUpDue: true }).map((c) => c.label)).toEqual([
    'New',
    'Not contacted 2h+',
    'Follow-up due',
  ]);
});
