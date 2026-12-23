/** @jest-environment jsdom */
/**
 * Story 5.8: every staff form that moves, transfers, edits or adds a session asks for the
 * free times and sends the length of the same session. Each test opens the real form, picks
 * in it, saves, and reads what went over the network: only fetch is replaced (and the date
 * and therapist pickers, by plain fields). Everyone here is made up.
 *
 * `api` is koott-b's answer to the free times: 'now' cuts every type and says its
 * `sessionMinutes`; 'before' is koott-b until 5.8, which says nothing and answers 50-minute
 * starts for a word it doesn't know.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.CSS ??= { escape: (s) => String(s) };
jest.mock('../../../board/base/date-picker/date-picker.tsx', () => ({
  DatePicker: ({ 'aria-label': label, value, onChange }) => (
    <input aria-label={label} value={value ? value.toString() : ''} onChange={(e) => onChange(e.target.value)} />
  ),
}));
jest.mock('../forms/pickers', () => ({
  TherapistPicker: ({ label = 'Therapist', value, onChange }) => <input aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />,
  ClientPicker: () => null,
}));
jest.mock('../../../../contexts/NotificationContext', () => ({ useNotification: () => ({ showError: jest.fn(), showSuccess: jest.fn(), showWarning: jest.fn() }) }));

import BookingForms from '../BookingForms';
import AdminEditSessionModal from '../../../staff/AdminEditSessionModal';
import BookNextForm from '../forms/BookNextForm';
import EditBookingForm from '../forms/EditBookingForm';
import ManualBookingForm from '../forms/ManualBookingForm';
import RescheduleForm from '../forms/RescheduleForm';
import TransferForm from '../forms/TransferForm';
import { clearFreeTimesCache } from '../forms/FreeTimes';

const DAY = '2099-01-05';
const MINUTES = {
  individual: 50, couple: 80, psychiatry_15: 15, psychiatry_30: 30,
  cs_init_parent: 60, cs_init_child: 90, cs_init_family: 120, cs_fu_1_child: 60, cs_fu_1_family: 90,
};
const OLD = ['individual', 'couple', 'psychiatry_15', 'psychiatry_30'];
const label = (t) => `${Math.floor(t / 60) % 12 || 12}:${String(t % 60).padStart(2, '0')} ${t < 720 ? 'AM' : 'PM'}`;
/** The starts of an 8:00 to 13:00 day: the length and a 10-minute break, over and over. */
const startsOf = (minutes) => {
  const list = [];
  for (let t = 480; t + minutes <= 780; t += minutes + 10) list.push(label(t));
  return list;
};

let api;
let sent;
let refusal;
let details;
const answer = (status, body) => ({
  ok: status < 400, status, headers: new Headers({ 'content-type': 'application/json' }),
  json: async () => body, text: async () => JSON.stringify(body), clone() { return this; },
});
beforeEach(() => {
  api = 'now';
  sent = [];
  refusal = null;
  details = null;
  jest.clearAllMocks();
  clearFreeTimesCache();
  Element.prototype.scrollIntoView = jest.fn();
  global.fetch = jest.fn(async (input, init = {}) => {
    const url = new URL(String(input), 'http://localhost');
    const path = url.pathname.replace(/^\/api/, '');
    const method = init.method || 'GET';
    const body = init.body ? JSON.parse(init.body) : null;
    sent.push({ method, path, query: Object.fromEntries(url.searchParams), body });
    if (path.endsWith('/availability')) {
      const type = url.searchParams.get('type');
      const minutes = api === 'now' || OLD.includes(type) ? MINUTES[type] : 50;
      return answer(200, {
        success: true,
        data: { availability: [{ date: url.searchParams.get('startDate'), available_slots: startsOf(minutes) }], ...(api === 'now' ? { sessionMinutes: minutes } : {}) },
      });
    }
    if (method !== 'GET' && refusal) return answer(refusal.status, { success: false, ...refusal });
    if (method === 'GET' && details && path === `/admin/sessions/${details.id}`) return answer(200, { success: true, data: { session: details } });
    return answer(200, { success: true, data: method === 'GET' ? [] : { id: 's-new' } });
  });
});

/** Only a session's own fields; `package_type` null: no package. */
let count = 0; // one id each: the Edit form keeps a session it has read
const booking = (package_type, session_type, more = {}) => ({
  id: `s-${count += 1}`, client_id: 'c-1', psychologist_id: 't-1', status: 'booked', price: 1000,
  client: { first_name: 'Test', last_name: 'Client' }, psychologist: { first_name: 'Test', last_name: 'Therapist' },
  scheduled_date: '2099-01-01', scheduled_time: '10:00:00', session_type,
  ...(package_type ? { package_id: 'k-1', package: { id: 'k-1', package_type, session_count: 3 } } : { package_id: 'k-1' }),
  ...more,
});
const actions = { rescheduled: jest.fn(), transferred: jest.fn(), bookedNext: jest.fn(), editSaved: jest.fn(), created: jest.fn() };
const show = (Form, b, more = {}) => render(<Form isOpen booking={b} onClose={jest.fn()} actions={actions} {...more} />);
const type = (name, value) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
const save = (name) => fireEvent.click(screen.getByRole('button', { name }));
const asked = () => sent.filter((r) => r.path.endsWith('/availability')).map((r) => r.query.type);
const freeTimes = async () => within(await screen.findByRole('group', { name: 'Free times' })).getAllByRole('button').map((b) => b.textContent);
const pick = async (time) => fireEvent.click(await screen.findByRole('button', { name: time }));
const writes = () => sent.filter((r) => r.method !== 'GET');
const chosenLength = () => within(screen.getByRole('radiogroup', { name: 'Length in minutes' })).getAllByRole('radio').find((r) => r.getAttribute('aria-checked') === 'true')?.textContent;
const lengths = () => within(screen.getByRole('radiogroup', { name: 'Length in minutes' })).getAllByRole('radio');

/** package, session type, its minutes, the free times that belong to them (and what an older koott-b is asked for). */
const TABLE = [
  ['package', 'couple', 80, 'couple'],
  ['package', 'individual', 50, 'individual'],
  ['grouped', 'couple', 80, 'couple'],
  ['grouped', 'individual', 50, 'individual'],
  ['couple_package_3', 'couple', 80, 'couple'],
  ['couple_package_3', 'individual', 80, 'couple'],
  ['package_3', 'couple', 80, 'couple'],
  ['package_3', 'individual', 50, 'individual'],
  ['psychiatry_15', 'couple', 15, 'psychiatry_15'],
  ['psychiatry_15', 'individual', 15, 'psychiatry_15'],
  ['psychiatry_30_package_3', 'individual', 30, 'psychiatry_30'],
  ['cs_init_child', 'couple', 90, 'cs_init_child', 'couple'],
  ['cs_init_child', 'individual', 90, 'cs_init_child', 'couple'],
  ['cs_fu_1_child', 'individual', 60, 'cs_fu_1_child', 'individual'],
  ['cs_init_family', 'individual', 120, 'cs_init_family', 'couple'],
  [null, 'couple', 80, 'couple'],
  [null, 'individual', 50, 'individual'],
];

describe.each(TABLE)('a session of %s, session type %s', (pkg, kind, minutes, times, before = times) => {
  test.each([
    ['with session_minutes', 'now', { session_minutes: minutes }, undefined],
    ['without it', 'before', {}, minutes],
  ])(`Book next, %s: ${minutes} minutes and the free times cut for them`, async (_l, version, more, duration) => {
    api = version;
    show(BookNextForm, booking(pkg, kind, more));
    expect(chosenLength()).toBe(String(minutes));
    type('Date', DAY);
    const cutFor = version === 'now' ? times : before;
    expect(await freeTimes()).toEqual(startsOf(MINUTES[cutFor]));
    expect(asked().at(-1)).toBe(cutFor);
    await pick(startsOf(MINUTES[cutFor])[1]);
    save('Book next session');
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].path).toBe('/admin/bookings/book-package-next-session');
    expect(writes()[0].body.duration_minutes).toBe(duration);
  });

  test.each([
    ['with session_minutes', { session_minutes: minutes }, undefined],
    ['without it', {}, minutes],
  ])(`Transfer, %s: starts at ${minutes} minutes`, async (_l, more, new_duration) => {
    show(TransferForm, booking(pkg, kind, more));
    expect(screen.getByLabelText('Length (minutes)')).toHaveValue(minutes);
    type('New therapist', 't-2');
    save('Transfer');
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({ method: 'POST', path: `/admin/sessions/s-${count}/transfer` });
    expect(writes()[0].body).toEqual({ new_psychologist_id: 't-2', ...(new_duration ? { new_duration } : {}) });
  });

});

/* The same sessions, one of each length, in the forms that send no length of their own. */
const ONE_OF_EACH = TABLE.filter(([pkg, kind]) => [
  'package/couple', 'couple_package_3/couple', 'package_3/individual', 'psychiatry_15/individual', 'cs_init_child/individual', 'cs_fu_1_child/individual', 'null/couple',
].includes(`${pkg}/${kind}`));

describe.each(ONE_OF_EACH)('a session of %s, session type %s', (pkg, kind, minutes, times, before = times) => {
  test.each([['now', times], ['before', before]])('Reschedule, koott-b %s 5.8: moved to the free times cut for it', async (version, cutFor) => {
    api = version;
    show(RescheduleForm, booking(pkg, kind));
    type('New date', DAY);
    expect(await freeTimes()).toEqual(startsOf(MINUTES[cutFor]));
    await pick(startsOf(MINUTES[cutFor])[1]);
    save('Reschedule');
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(asked().at(-1)).toBe(cutFor);
    expect(writes()[0]).toMatchObject({ method: 'PUT', path: `/admin/sessions/s-${count}` });
    expect(writes()[0].body).toMatchObject({ scheduled_date: DAY });
  });

  test.each([['now', times], ['before', before]])('Edit, koott-b %s 5.8: the free times cut for it', async (version, cutFor) => {
    api = version;
    details = booking(pkg, kind);
    show(EditBookingForm, details);
    expect(await freeTimes()).toEqual(startsOf(MINUTES[cutFor]));
    await pick(startsOf(MINUTES[cutFor])[1]);
    save(/^Save/);
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(asked().at(-1)).toBe(cutFor);
    expect(writes()[0].path).toBe(`/admin/sessions/s-${count}`);
  });

  test.each([['now', times], ['before', before]])('the finance window, koott-b %s 5.8: the free times cut for it', async (version, cutFor) => {
    api = version;
    render(<AdminEditSessionModal isOpen session={booking(pkg, kind)} onClose={jest.fn()} onSuccess={jest.fn()} />);
    expect(await screen.findByRole('button', { name: startsOf(MINUTES[cutFor])[1] })).toBeInTheDocument();
    expect(asked().at(-1)).toBe(cutFor);
  });
});

describe('a length staff choose', () => {
  test.each([['with session_minutes', { session_minutes: 80 }], ['without it', {}]])('Book next, %s: the length chosen is sent, with free times that have room for it', async (_l, more) => {
    show(BookNextForm, booking('couple_package_3', 'couple', more));
    fireEvent.click(lengths().find((r) => r.textContent === '50'));
    type('Date', DAY);
    await pick('9:00 AM');
    expect(asked()).toEqual(['individual']);
    save('Book next session');
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body.duration_minutes).toBe(50);
  });

  test('Transfer: a length changed is sent; changed back, it is not', async () => {
    const { unmount } = show(TransferForm, booking('package_3', 'package', { session_minutes: 50 }));
    type('New therapist', 't-2');
    type('Length (minutes)', '45');
    save('Transfer');
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body.new_duration).toBe(45);
    unmount();
    show(TransferForm, booking('package_3', 'package', { session_minutes: 50 }));
    type('New therapist', 't-2');
    type('Length (minutes)', '45');
    type('Length (minutes)', '50');
    save('Transfer');
    await waitFor(() => expect(writes()).toHaveLength(2));
    expect(writes()[1].body).toEqual({ new_psychologist_id: 't-2' });
  });

  test.each([['auto', 'individual'], ['80', 'couple'], ['50', 'individual']])('New booking, length %s: the free times of %s', async (duration, times) => {
    render(<ManualBookingForm isOpen onClose={jest.fn()} actions={actions} />);
    type('Therapist', 't-1');
    if (duration !== 'auto') {
      fireEvent.click(screen.getByRole('button', { name: /Length/ }));
      fireEvent.click(await screen.findByRole('option', { name: { 80: '1 hr 20 min', 50: '50 minutes' }[duration] }));
    }
    type('Session date', DAY);
    expect(await freeTimes()).toEqual(startsOf(MINUTES[times]));
    expect(asked()).toEqual([times]);
  });
});

/* What the new koott-b books when Book next sends no length is the package's own. */
describe('Book next, a length typed for one session', () => {
  const bookIt = async (cutFor, minutes) => {
    expect(chosenLength()).toBe(String(minutes));
    type('Date', DAY);
    const time = startsOf(MINUTES[cutFor])[1];
    await pick(time);
    expect(asked()).toEqual([cutFor]);
    expect(screen.getByText(new RegExp(`${time} · ${minutes} min`))).toBeInTheDocument();
    save('Book next session');
    await waitFor(() => expect(writes()).toHaveLength(1));
    return writes()[0].body.duration_minutes;
  };

  test.each([
    ['couple_package_3', 'couple', 50, 'couple', 80],
    ['cs_init_child', 'individual', 50, 'cs_init_child', 90],
    ['package', 'couple', 50, 'couple', 80],
    ['package_3', 'individual', 100, 'individual', 50],
    ['psychiatry_15', 'individual', 30, 'psychiatry_15', 15],
    ['package_3', 'assessment', 45, 'individual', 50],
  ])('from a session of %s (%s) typed %i: the package’s own, and nothing sent', async (pkg, kind, typed, cutFor, minutes) => {
    show(BookNextForm, booking(pkg, kind, { session_minutes: typed }));
    expect(await bookIt(cutFor, minutes)).toBeUndefined();
  });

  test.each([
    ['couple_package_3', 'couple', 80, 'couple'],
    ['cs_init_child', 'individual', 90, 'cs_init_child'],
    ['package_3', undefined, 80, 'couple'], // a couple's: only the length says so
    ['package_3', undefined, 50, 'individual'],
  ])('from a packages row of %s (%s): its session_minutes, %i', async (pkg, kind, minutes, cutFor) => {
    show(BookNextForm, booking(pkg, kind, { session_minutes: minutes }), { ofPackage: true });
    expect(await bookIt(cutFor, minutes)).toBeUndefined();
  });

  test('from a packages row of today’s koott-b (no session_minutes): the package’s own, sent', async () => {
    show(BookNextForm, booking('couple_package_3', undefined), { ofPackage: true });
    expect(await bookIt('couple', 80)).toBe(80);
  });

  test('the length chosen is sent, also when it is the one typed before', async () => {
    show(BookNextForm, booking('couple_package_3', 'couple', { session_minutes: 50 }));
    fireEvent.click(lengths().find((r) => r.textContent === '50'));
    expect(await bookIt('individual', 50)).toBe(50);
  });

  // koott-b with `next_session_minutes`: an older couple's package, of a type that sells 50.
  describe('koott-b says the length of the next one', () => {
    const older = (more) => booking('package', 'individual', { session_minutes: 50, ...more });
    const reads = () => sent.filter((r) => /^\/admin\/sessions\/s-\d+$/.test(r.path)).length;

    test('read with the session: its length, its free times, and nothing sent', async () => {
      const row = older();
      details = { ...row, next_session_minutes: 80 };
      show(BookNextForm, row);
      await waitFor(() => expect(chosenLength()).toBe('80'));
      expect(await bookIt('couple', 80)).toBeUndefined();
      expect(reads()).toBe(1);
    });

    test('there already (opened from the drawer): not read again', async () => {
      show(BookNextForm, older({ next_session_minutes: 80 }));
      expect(await bookIt('couple', 80)).toBeUndefined();
      expect(reads()).toBe(0);
    });

    test('it comes after the date was picked: no free times of another length before it, and still nothing sent', async () => {
      const row = older();
      const usual = global.fetch.getMockImplementation();
      let come;
      global.fetch.mockImplementation((input, init) => (String(input).includes(`/admin/sessions/${row.id}`)
        ? new Promise((done) => { come = () => done(usual(input, init)); }) : usual(input, init)));
      details = { ...row, next_session_minutes: 80 };
      show(BookNextForm, row);
      type('Date', DAY);
      expect(await screen.findByText('Loading free times…')).toBeInTheDocument();
      expect(asked()).toEqual([]);
      await waitFor(() => expect(come).toBeDefined());
      come();
      expect(await freeTimes()).toEqual(startsOf(80));
      expect(await bookIt('couple', 80)).toBeUndefined();
    });

    test('a length staff choose is sent all the same', async () => {
      show(BookNextForm, older({ next_session_minutes: 80 }));
      fireEvent.click(lengths().find((r) => r.textContent === '50'));
      expect(await bookIt('individual', 50)).toBe(50);
    });

    test.each([
      ['null: no package with sessions left', { next_session_minutes: null }],
      ['missing: today’s koott-b', {}],
      ['the read failed', null],
    ])('%s: as before, and the form works', async (_label, more) => {
      const row = older();
      details = more && { ...row, ...more };
      show(BookNextForm, row);
      expect(await bookIt('individual', 50)).toBeUndefined();
    });

    test('a packages row has its own length and reads nothing', async () => {
      show(BookNextForm, booking('package', 'individual', { session_minutes: 80, next_session_minutes: 50 }), { ofPackage: true });
      expect(await bookIt('couple', 80)).toBeUndefined();
      expect(reads()).toBe(0);
    });
  });

  test('the Bookings page says which of the two it opens', () => {
    const forms = (kind, b) => <BookingForms actions={{ ...actions, modal: { kind, booking: b }, closeModal: jest.fn() }} />;
    const typed = booking('couple_package_3', 'couple', { session_minutes: 50 });
    const { unmount } = render(forms('bookNext', typed));
    expect(chosenLength()).toBe('80');
    unmount();
    render(forms('bookNextOfPackage', typed));
    expect(chosenLength()).toBe('50');
  });
});

describe('session_minutes is there but null: koott-b could not read it just then', () => {
  const unread = () => booking('cs_init_child', 'individual', { session_minutes: null });

  test('Transfer claims no length and sends none', async () => {
    show(TransferForm, unread());
    expect(screen.getByLabelText('Length (minutes)')).toHaveValue(null);
    expect(screen.getByPlaceholderText('Keep the length')).toBeInTheDocument();
    type('New therapist', 't-2');
    save('Transfer');
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body).toEqual({ new_psychologist_id: 't-2' });
  });

  test('Transfer sends one that staff typed, the usual one too', async () => {
    show(TransferForm, unread());
    type('New therapist', 't-2');
    type('Length (minutes)', '90');
    save('Transfer');
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body.new_duration).toBe(90);
  });

  test('Book next sends none', async () => {
    show(BookNextForm, unread());
    expect(chosenLength()).toBe('90');
    type('Date', DAY);
    await pick('9:40 AM');
    save('Book next session');
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body.duration_minutes).toBeUndefined();
  });
});

describe('another session type picked in an edit form', () => {
  // [the form, how its session type is picked]
  const EDITS = [
    ['Edit', (b) => { details = b; show(EditBookingForm, b); }, async (words) => {
      fireEvent.click(screen.getByRole('button', { name: /Session type/ }));
      fireEvent.click(await screen.findByRole('option', { name: words }));
    }],
    ['the finance window', (b) => render(<AdminEditSessionModal isOpen session={b} onClose={jest.fn()} onSuccess={jest.fn()} />), async (words) => {
      const box = [...document.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value === 'free_assessment'));
      fireEvent.change(box, { target: { value: [...box.options].find((o) => words.test(o.text)).value } });
    }],
  ];

  test.each(EDITS)('%s: a typed length decides while the type stays, not once another is picked', async (_form, open, choose) => {
    open(booking(null, 'individual', { session_minutes: 100 }));
    expect(await screen.findByRole('button', { name: '9:30 AM' })).toBeInTheDocument();
    expect(new Set(asked())).toEqual(new Set(['couple'])); // the starts for 100 minutes
    await choose(/^Package session$/i);
    expect(await screen.findByRole('button', { name: '9:00 AM' })).toBeInTheDocument();
    expect(asked().at(-1)).toBe('individual');
  });

  test.each(EDITS)('%s: from individual to couple, the couple’s starts', async (_form, open, choose) => {
    open(booking(null, 'individual', { session_minutes: 50 }));
    expect(await screen.findByRole('button', { name: '9:00 AM' })).toBeInTheDocument();
    expect(new Set(asked())).toEqual(new Set(['individual']));
    await choose(/^Couple$/);
    expect(await screen.findByRole('button', { name: '9:30 AM' })).toBeInTheDocument();
    expect(asked().at(-1)).toBe('couple');
  });
});

describe('a length no package has, typed by staff before (session_minutes)', () => {
  test.each([
    [45, 'individual', '45 min'], [100, 'couple', '1 hr 40 min'],
  ])('%i minutes: moved to starts with room for it', async (session_minutes, times, words) => {
    show(RescheduleForm, booking('package_3', 'package', { session_minutes }));
    type('New date', DAY);
    expect(await freeTimes()).toEqual(startsOf(MINUTES[times]));
    expect(screen.getByText(new RegExp(`Session length: ${words}`))).toBeInTheDocument();
  });

  test('Book next from the packages view offers it, and a start where it does not fit is refused in the form', async () => {
    refusal = { status: 409, code: 'SLOT_TAKEN', message: 'That time overlaps another booking.' };
    show(BookNextForm, booking('package_3', 'package', { session_minutes: 100 }), { ofPackage: true });
    expect(chosenLength()).toBe('100');
    type('Date', DAY);
    await pick('9:30 AM');
    save('Book next session');
    expect(await screen.findByRole('alert')).toHaveTextContent('That time overlaps another booking.');
    expect(actions.bookedNext).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '9:30 AM' })).toHaveAttribute('aria-pressed', 'true'); // still in the form
    refusal = null;
    await pick('11:00 AM');
    save('Book next session');
    await waitFor(() => expect(actions.bookedNext).toHaveBeenCalled());
  });
});
