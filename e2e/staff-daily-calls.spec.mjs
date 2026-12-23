// Story 16.2: the daily staff pages send the same calls with the same bodies
// after they moved onto BoardUI parts. Written and passed against today's pages
// (koott-f 555ef55) before the rebuild: Tasks (lists, filters, a new task, the
// task drawer's edits, comment with a mention, pick it up, done), the task bar
// (quick add, report a problem, notifications), the safety alert, refund
// requests (don't refund, refund with confirm), Training (mark a lesson done)
// and the blog clinical check. The selectors are the words on screen, which
// the rebuild keeps.
import { expect, test } from '@playwright/test';
import { openAs } from './support/smoke.mjs';
import {
  BLOG_REVIEW, REFUNDS, TASK_DETAIL, TASKS, TASKS_API, TRAINING,
} from './support/staffDailyData.mjs';

const sent = (requests, method, path) => requests.filter((r) => r.method === method && r.path === path);
const lastQuery = (requests) => requests.filter((r) => r.method === 'GET' && r.path === '/tasks').at(-1)?.query;

let tab;
test.afterEach(async () => {
  await tab?.close();
  tab = null;
});

test('Tasks: lists, filters and a new task send what they did', async ({ browser }, testInfo) => {
  tab = await openAs(browser, testInfo, 'operations');
  const { page, requests } = tab;
  tab.setApi({ ...TASKS_API('u-ops'), 'POST /tasks': { task: { ...TASKS[0], id: 'tk1' } } });
  await page.goto('/operations/tasks');
  await expect(page.getByText('Call Asha about her package').first()).toBeVisible();
  expect(lastQuery(requests)).toEqual({ view: 'mine' });

  await page.getByRole('button', { name: 'Overdue', exact: true }).click();
  await expect.poll(() => lastQuery(requests)).toEqual({ view: 'overdue' });
  await page.getByRole('button', { name: 'Archived', exact: true }).click();
  await expect.poll(() => lastQuery(requests)).toEqual({ view: 'visible', archived: '1' });
  await page.getByRole('button', { name: 'My tasks', exact: true }).click();
  await expect.poll(() => lastQuery(requests)).toEqual({ view: 'mine' });

  await page.getByRole('combobox').filter({ hasText: 'Any priority' }).selectOption({ label: 'Urgent' });
  await expect.poll(() => lastQuery(requests)).toEqual({ view: 'mine', priority: 'urgent' });
  await page.getByPlaceholder('Search tasks').fill('Asha');
  await expect.poll(() => lastQuery(requests)).toEqual({ view: 'mine', priority: 'urgent', q: 'Asha' });
  await page.getByPlaceholder('Search tasks').fill('');
  await page.getByRole('combobox').filter({ hasText: 'Any priority' }).selectOption({ label: 'Any priority' });
  await expect.poll(() => lastQuery(requests)).toEqual({ view: 'mine' });

  // A new task with everything filled in.
  await page.getByRole('button', { name: /New task/ }).click();
  const title = page.getByPlaceholder('What needs doing? e.g. Reschedule client K-1042');
  await title.fill('Ring the clinic');
  // The title's placeholder changes once a template is picked; the form is the one with Create task.
  const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Create task' }) });
  await form.getByRole('button', { name: 'Give it to…' }).click();
  await page.getByPlaceholder('Search people or teams').fill('Staff');
  await page.getByRole('button', { name: /^E2E Staff/ }).click();
  await form.locator('input[type="date"]').fill('2026-12-24');
  await form.getByRole('button', { name: 'Urgent', exact: true }).click();
  await form.getByRole('button', { name: 'More options' }).click();
  await form.getByPlaceholder('Details (no clinical information)').fill('Ask for the new opening hours.');
  await form.locator('select').nth(0).selectOption({ label: 'New client onboarding (4 steps)' });
  await form.locator('select').nth(1).selectOption({ label: 'Every Friday' });
  await form.getByRole('button', { name: 'Create task' }).click();
  await expect.poll(() => sent(requests, 'POST', '/tasks').length).toBe(1);
  expect(sent(requests, 'POST', '/tasks')[0].body).toEqual({
    title: 'Ring the clinic',
    assignee_type: 'user',
    assignee_id: 'u-staff',
    deadline: '2026-12-24T12:30:00.000Z',
    deadline_has_time: false,
    priority: 'urgent',
    details: 'Ask for the new opening hours.',
    template_key: 'onboarding',
    recurrence: 'weekly:5',
  });
  // The new task opens (its ?task= is in the address).
  await expect(page.getByText('She prefers evening calls.')).toBeVisible();
  await expect(page).toHaveURL(/[?&]task=tk1/);
});

test('Tasks: the task drawer sends each edit, the comment, pick it up and done', async ({ browser }, testInfo) => {
  tab = await openAs(browser, testInfo, 'operations');
  const { page, requests } = tab;
  const team = { type: 'team', id: 't1', key: 'team:t1', name: 'Operations' };
  const detail = { ...TASK_DETAIL, task: { ...TASK_DETAIL.task, assignee: team } };
  tab.setApi({
    ...TASKS_API('u-ops'),
    'GET /tasks/tk1': detail,
    'PATCH /tasks/tk1': { task: detail.task },
    'POST /tasks/tk1/comments': { comment: { id: 'cm2' } },
    'POST /tasks/tk1/claim': { task: detail.task },
  });
  await page.goto('/operations/tasks?task=tk1');
  const drawer = page.getByRole('dialog').filter({ hasText: 'She prefers evening calls.' });
  await expect(drawer).toBeVisible();
  const patches = () => sent(requests, 'PATCH', '/tasks/tk1').map((r) => r.body);

  await drawer.getByRole('button', { name: 'In progress', exact: true }).click();
  await expect.poll(patches).toEqual([{ status: 'in_progress' }]);
  await drawer.getByRole('button', { name: 'Low', exact: true }).click();
  await expect.poll(() => patches().at(-1)).toEqual({ priority: 'low' });
  await drawer.locator('select').selectOption({ label: 'Every Friday' });
  await expect.poll(() => patches().at(-1)).toEqual({ recurrence: 'weekly:5' });
  const details = drawer.getByPlaceholder('Add details — never clinical information');
  await details.fill('Offer the evening slot.');
  await details.blur();
  await expect.poll(() => patches().at(-1)).toEqual({ details: 'Offer the evening slot.' });
  await drawer.getByPlaceholder('Add a step').fill('Book the room');
  await drawer.getByRole('button', { name: 'Add', exact: true }).click();
  await expect.poll(() => patches().at(-1)?.checklist?.length).toBe(3);
  const checklist = patches().at(-1).checklist;
  expect(checklist.slice(0, 2)).toEqual(detail.task.checklist);
  expect(checklist[2]).toEqual({ id: expect.any(String), text: 'Book the room', done: false });

  await drawer.getByRole('button', { name: 'Pick it up' }).click();
  await expect.poll(() => sent(requests, 'POST', '/tasks/tk1/claim').length).toBe(1);
  expect(sent(requests, 'POST', '/tasks/tk1/claim')[0].body).toBeUndefined();

  await drawer.getByPlaceholder('Write a comment…').fill('Called her');
  await drawer.getByRole('button', { name: '@ Mention…' }).click();
  await page.getByPlaceholder('Search people or teams').fill('Ravi');
  await page.getByRole('button', { name: /^Ravi Rao/ }).click();
  await expect(drawer.getByPlaceholder('Write a comment…')).toHaveValue('Called her @Ravi Rao ');
  await drawer.getByRole('button', { name: 'Comment', exact: true }).click();
  await expect.poll(() => sent(requests, 'POST', '/tasks/tk1/comments').length).toBe(1);
  expect(sent(requests, 'POST', '/tasks/tk1/comments')[0].body).toEqual({ body: 'Called her @Ravi Rao', mentions: [{ type: 'psychologist', id: 'p1' }] });

  await drawer.getByRole('button', { name: 'Mark done' }).click();
  await expect.poll(() => patches().at(-1)).toEqual({ status: 'done' });

  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect(page).not.toHaveURL(/task=/);
});

test('Task bar: quick add, report a problem and notifications send what they did', async ({ browser }, testInfo) => {
  tab = await openAs(browser, testInfo, 'operations');
  const { page, requests } = tab;
  tab.setApi({ ...TASKS_API('u-ops'), 'POST /tasks': { task: { id: 'tk9' } }, 'POST /tasks/report': { task: { id: 'tk10' } } });
  await page.goto('/operations/tasks');
  await expect(page.getByText('Call Asha about her package').first()).toBeVisible();

  await page.getByRole('button', { name: 'Quick add a task' }).click();
  await page.getByPlaceholder('What needs doing? e.g. Reschedule client K-1042').fill('Order printer paper');
  await page.getByRole('button', { name: 'Create task' }).click();
  await expect(page.getByText('Task created.')).toBeVisible();
  expect(sent(requests, 'POST', '/tasks').map((r) => r.body)).toEqual([
    { title: 'Order printer paper', assignee_type: 'user', assignee_id: 'u-ops', deadline: null, deadline_has_time: false, priority: 'normal' },
  ]);

  await page.getByRole('button', { name: 'Report a problem' }).click();
  await page.getByPlaceholder('What went wrong, in one line').fill('Export button does nothing');
  await page.getByPlaceholder('What did you do, and what did you expect? (no client details)').fill('Clicked Export on Tasks.');
  await page.getByRole('combobox').filter({ hasText: 'Important' }).selectOption({ label: 'Can wait' });
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByText('Thanks — the developers have it as a task.')).toBeVisible();
  const report = sent(requests, 'POST', '/tasks/report')[0].body;
  expect(report).toEqual({
    summary: 'Export button does nothing', details: 'Clicked Export on Tasks.', priority: 'normal',
    page: expect.stringMatching(/\/operations\/tasks$/), userAgent: expect.any(String),
  });

  // While that window closes (0.3 s) it still takes the clicks meant for the bar.
  await expect(page.getByPlaceholder('What went wrong, in one line')).toHaveCount(0);
  await page.getByRole('button', { name: /^Notifications/ }).click();
  await page.getByRole('button', { name: 'Mark all read' }).click();
  await expect.poll(() => sent(requests, 'POST', '/tasks/notifications/read').length).toBe(1);
  expect(sent(requests, 'POST', '/tasks/notifications/read')[0].body).toEqual({});
  // (The mock still answers the note as unread.) Opening it marks it read and goes to the task.
  await page.getByText('E2E Admin gave you a task').click();
  await expect(page).toHaveURL(/\/operations\/tasks\?task=tk1$/);
  expect(sent(requests, 'POST', '/tasks/notifications/read').map((r) => r.body)).toEqual([{}, { ids: ['n1'] }]);
});

test('Safety alert: the therapist\'s alert goes with its summary and phone', async ({ browser }, testInfo) => {
  tab = await openAs(browser, testInfo, 'psychologist');
  const { page, requests } = tab;
  tab.setApi({ 'POST /safety/alerts': { leadSet: true, emailed: true } });
  await page.goto('/psychologist');
  await page.getByRole('button', { name: /Urgent safety concern/ }).filter({ visible: true }).first().click();
  await page.getByPlaceholder(/What is happening now/).fill('K-1A2B3C said they have a plan tonight.');
  await page.getByPlaceholder('How to reach you right now (phone)').fill('+91 98765 43210');
  await page.getByRole('button', { name: 'Send to the clinical lead now' }).click();
  await expect(page.getByText(/Sent to the clinical lead and emailed/)).toBeVisible();
  expect(sent(requests, 'POST', '/safety/alerts').map((r) => r.body)).toEqual([
    { summary: 'K-1A2B3C said they have a plan tonight.', contact_now: '+91 98765 43210' },
  ]);
});

test('Refund requests: lists, don\'t refund and a refund send what they did', async ({ browser }, testInfo) => {
  tab = await openAs(browser, testInfo, 'operations');
  const { page, requests } = tab;
  tab.setApi({ ...REFUNDS, 'POST /refunds/rf2/reject': { client: { told: false, message: 'We have no email address of this client. Please tell the client yourself.' } }, 'POST /refunds/rf1/refund': {} });
  await page.goto('/operations');
  await page.getByRole('button', { name: 'Refund requests: 2 waiting' }).click();
  await expect(page.getByText(/Asha Menon · ₹1,500/)).toBeVisible();
  expect(sent(requests, 'GET', '/refunds').map((r) => r.query)).toEqual([{ status: 'open' }]);
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect.poll(() => sent(requests, 'GET', '/refunds').at(-1).query).toEqual({ status: 'done' });
  await page.getByRole('button', { name: 'Waiting', exact: true }).click();
  await expect.poll(() => sent(requests, 'GET', '/refunds').at(-1).query).toEqual({ status: 'open' });

  // A client asking to cancel within 24 h: keep the session, with a note.
  await page.getByText(/Wants to cancel · Joseph K/).click();
  await page.getByRole('button', { name: 'Keep the session', exact: true }).first().click();
  await page.getByLabel(/Why the session stays/).fill('Too late to cancel.');
  await page.getByRole('button', { name: 'Keep the session', exact: true }).last().click();
  await expect.poll(() => sent(requests, 'POST', '/refunds/rf2/reject').length).toBe(1);
  expect(sent(requests, 'POST', '/refunds/rf2/reject')[0].body).toEqual({ note: 'Too late to cancel.', noteForClient: true });
  await expect(page.getByRole('alert').filter({ hasText: 'Joseph K' })).toContainText('Please tell the client yourself.');
  await page.getByRole('button', { name: 'Close this notice' }).click();

  // A paid cancellation: refund ₹1,000 of ₹1,500, with the confirm step.
  await page.getByText(/^Asha Menon · ₹1,500/).click();
  await page.getByLabel(/Amount \(₹\)/).fill('1000');
  await page.getByLabel('Note (optional)').fill('Half the fee kept.');
  await page.getByRole('button', { name: 'Refund ₹1,000' }).click();
  await expect(page.getByText(/back to Asha Menon through Razorpay\? This cannot be undone\./)).toBeVisible();
  expect(sent(requests, 'POST', '/refunds/rf1/refund')).toEqual([]);
  await page.getByRole('button', { name: 'Yes, refund ₹1,000' }).click();
  await expect.poll(() => sent(requests, 'POST', '/refunds/rf1/refund').length).toBe(1);
  expect(sent(requests, 'POST', '/refunds/rf1/refund')[0].body).toEqual({ amount: 1000, note: 'Half the fee kept.' });
});

// Story 5.8: Razorpay gave no clear answer about a refund.
test('An unclear refund: never sent twice, looked for again, then settled', async ({ browser }, testInfo) => {
  tab = await openAs(browser, testInfo, 'operations');
  const { page, requests } = tab;
  const [asked, other] = REFUNDS['GET /refunds'].requests;
  let now = { ...asked, unclear: false, fixedAmount: null, notSentFrom: null };
  const list = ({ query }) => ({ requests: (query.get('status') === 'done') === (now.status === 'refunded') ? [now, other] : [other] });
  tab.setApi({
    ...REFUNDS,
    'GET /refunds': list,
    'POST /refunds/rf1/refund': (ctx) => {
      now = { ...now, status: 'processing', unclear: true, canRefund: false, notSentFrom: '2099-01-05T20:00:00.000Z' };
      return ctx.raw(502, { success: false, code: 'REFUND_UNKNOWN', message: 'Razorpay gave no clear answer. Koott looks for the refund.' });
    },
    'POST /refunds/rf1/check': () => ({ request: now, found: false }),
  });
  await page.goto('/operations');
  await page.getByRole('button', { name: 'Refund requests: 2 waiting' }).click();
  await page.getByText(/^Asha Menon · ₹1,500/).click();
  await page.getByRole('button', { name: 'Refund ₹1,500' }).click();
  await page.getByRole('button', { name: 'Yes, refund ₹1,500' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Razorpay gave no clear answer. Koott looks for the refund.' })).toBeVisible();
  await expect(page.getByText('No clear answer', { exact: true })).toBeVisible();
  await expect(page.getByText(/you can say so here from 6 Jan 2099/)).toBeVisible();
  await expect(page.getByRole('button', { name: /refund ₹|Refunded by hand/i })).toHaveCount(0);

  await page.getByRole('button', { name: 'Look again now' }).click();
  await expect(page.getByText('Razorpay does not show this refund yet. Nothing was changed.')).toBeVisible();
  tab.setApi({
    ...REFUNDS,
    'GET /refunds': list,
    'POST /refunds/rf1/check': () => { now = { ...now, status: 'refunded', unclear: false, amount_refunded: 1500, notSentFrom: null }; return { request: now, found: true }; },
  });
  await page.getByRole('button', { name: 'Look again now' }).click();
  await expect(page.getByText(/^Razorpay has a refund for this\./)).toBeVisible();
  await expect(page.getByRole('button', { name: /refund ₹|Refunded by hand|Look again/i })).toHaveCount(0);
  expect(sent(requests, 'POST', '/refunds/rf1/refund')).toHaveLength(1);
  expect(sent(requests, 'POST', '/refunds/rf1/check').map((r) => r.body)).toEqual([{}, {}]);
});

test('Training: a lesson is marked done, and undone', async ({ browser }, testInfo) => {
  tab = await openAs(browser, testInfo, 'staff');
  const { page, requests } = tab;
  tab.setApi({ ...TASKS_API('u-staff'), ...TRAINING, 'POST /training/lessons/l2/complete': {}, 'DELETE /training/lessons/l1/complete': {} });
  await page.goto('/staff/training');
  await expect.poll(() => sent(requests, 'GET', '/training').length).toBeGreaterThan(0);
  expect(new Set(sent(requests, 'GET', '/training').map((r) => JSON.stringify(r.query)))).toEqual(new Set([JSON.stringify({ mine: '1' })]));
  await page.getByText('Safeguarding basics').click();
  await expect(page.getByText('Call the clinical lead first.')).toBeVisible();
  await page.getByRole('button', { name: 'Mark as done' }).click();
  await expect.poll(() => sent(requests, 'POST', '/training/lessons/l2/complete').length).toBe(1);
  await page.getByRole('button', { name: /Spotting risk/ }).click();
  await page.getByRole('button', { name: 'Done ✓ (undo)' }).click();
  await expect.poll(() => sent(requests, 'DELETE', '/training/lessons/l1/complete').length).toBe(1);
});

test('Blog clinical check: notes go on the task, then it is marked done', async ({ browser }, testInfo) => {
  tab = await openAs(browser, testInfo, 'psychologist');
  const { page, requests } = tab;
  tab.setApi({ ...BLOG_REVIEW, 'POST /tasks/tb1/comments': {}, 'PATCH /tasks/tb1': { task: { id: 'tb1', status: 'done' } } });
  await page.goto('/psychologist/blog-review?task=tb1');
  await expect(page.getByRole('heading', { level: 1, name: 'Helping your child sleep' })).toBeVisible();
  await page.getByPlaceholder('Anything clinically wrong, missing or unclear — quote the line.').fill('Line 2: say "about an hour".');
  await page.getByRole('button', { name: 'Send notes' }).click();
  await expect(page.getByText('Notes sent on the task.')).toBeVisible();
  await page.getByRole('button', { name: 'Checked — mark done' }).click();
  await expect(page.getByText("Thanks — Marketing can see it's checked.")).toBeVisible();
  expect(sent(requests, 'POST', '/tasks/tb1/comments').map((r) => r.body)).toEqual([{ body: 'Line 2: say "about an hour".', mentions: [] }]);
  expect(sent(requests, 'PATCH', '/tasks/tb1').map((r) => r.body)).toEqual([{ status: 'done' }]);
});
