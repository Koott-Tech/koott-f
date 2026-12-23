/** @jest-environment jsdom */
// Story 5.1: PostHog is never told which answer was tapped on a public assessment; every
// other page is recorded as before.
import { redactPostHogEvent } from '../posthogEvents';

const at = (path) => `https://koott.in${path}`;
const event = (name, properties) => ({ event: name, properties });

test.each(['$autocapture', '$rageclick', '$dead_click'])('%s: not from an assessment, still from elsewhere', (name) => {
  for (const slug of ['big-five', 'dass-21', 'kalyana-raman']) {
    expect(redactPostHogEvent(event(name, { $current_url: at(`/assessments/${slug}?utm_source=x`) }))).toBeNull();
  }
  expect(redactPostHogEvent(event(name, { $current_url: at('/jobs') }))).not.toBeNull();
  expect(redactPostHogEvent(event(name, { $current_url: at('/assessments/adhd-assessment') }))).not.toBeNull();
});

test('heatmap points taken on an assessment are dropped, also when they are sent from a later page', () => {
  const points = [{ x: 1, y: 2, type: 'click' }];
  const sent = redactPostHogEvent(event('$$heatmap', { $current_url: at('/jobs'), $heatmap_data: { [at('/assessments/dass-21')]: points, [at('/jobs')]: points } }));
  expect(sent.properties.$heatmap_data).toEqual({ [at('/jobs')]: points });
  expect(redactPostHogEvent(event('$$heatmap', { $heatmap_data: { [at('/assessments/dass-21')]: points } }))).toBeNull();
});

// Story 5.2: the forms for completing a session ask about a client's health.
test('no click and no heatmap point from a page with a completion form; other staff pages as before', () => {
  const points = [{ x: 1, y: 2, type: 'click' }];
  for (const path of ['/psychologist/sessions', '/admin/bookings?booking=b1', '/operations/bookings', '/marketing/bookings/']) {
    for (const name of ['$autocapture', '$rageclick', '$dead_click']) expect(redactPostHogEvent(event(name, { $current_url: at(path) }))).toBeNull();
    expect(redactPostHogEvent(event('$$heatmap', { $heatmap_data: { [at(path)]: points } }))).toBeNull();
    expect(redactPostHogEvent(event('$pageview', { $current_url: at(path) }))).not.toBeNull();
  }
  for (const path of ['/psychologist', '/psychologist/assessments', '/admin/clients']) {
    expect(redactPostHogEvent(event('$autocapture', { $current_url: at(path) }))).not.toBeNull();
  }
});

test('heatmap points name no condition page: the address is redacted, and pages that become one keep all their points', () => {
  const point = (x) => ({ x, y: 2, type: 'click' });
  const { properties } = redactPostHogEvent(event('$$heatmap', { $heatmap_data: {
    [at('/anxiety-treatment?utm_term=panic')]: [point(1)], [at('/depression-treatment')]: [point(3)], [at('/jobs')]: [point(5)],
  } }));
  expect(properties.$heatmap_data).toEqual({ [at('/topic')]: [point(1), point(3)], [at('/jobs')]: [point(5)] });
});

test('a page view of an assessment goes out with a redacted address and no title', () => {
  const { properties } = redactPostHogEvent(event('$pageview', { $current_url: at('/assessments/dass-21'), $pathname: '/assessments/dass-21', title: 'DASS-21', $referrer: at('/x?y=1') }));
  expect(properties.$pathname).toBe('/assessments');
  expect(JSON.stringify(properties)).not.toMatch(/dass/i);
  expect(properties.$referrer).toBe('https://koott.in');
});

// Every shape in which the installed posthog-js puts an address into an event (1.458),
// each with a condition page or an assessment in it. None may name the page.
describe('addresses at any depth', () => {
  const SECRET = /dass|anxiety|panic|aswathy/i;
  const dass = at('/assessments/dass-21');
  const topic = at('/anxiety-treatment?utm_source=google&utm_term=panic#panic');
  const clean = (e) => { const out = redactPostHogEvent(e); expect(JSON.stringify(out)).not.toMatch(SECRET); return out; };

  test('web vitals: the address inside each metric, and the element a slow tap was on', () => {
    const metric = (name, url) => ({ name, value: 12, $current_url: url, $session_id: 's1', attribution: { interactionTarget: '#dass-option-3', url } });
    const { properties: p } = clean(event('$web_vitals', { $current_url: dass, $web_vitals_INP_event: metric('INP', dass), $web_vitals_LCP_event: metric('LCP', topic), $web_vitals_INP_value: 12 }));
    expect(p.$web_vitals_INP_event).toEqual({ name: 'INP', value: 12, $current_url: at('/assessments'), $session_id: 's1' });
    expect(p.$web_vitals_LCP_event.$current_url).toBe(at('/topic?utm_source=google'));
    expect(p.$web_vitals_INP_value).toBe(12);
  });

  test('exceptions: the message and the files of the stack, chained causes too', () => {
    const { properties: p } = clean(event('$exception', { $exception_list: [
      { type: 'Error', value: `Failed to fetch ${topic} (again)`, stacktrace: { frames: [{ filename: `${dass}`, lineno: 3, colno: 7, in_app: true }] } },
      { type: 'Error', value: 'Cannot load /assessments/dass-21/page.js' },
    ] }));
    expect(p.$exception_list[0].value).toBe(`Failed to fetch ${at('/topic?utm_source=google')} (again)`);
    expect(p.$exception_list[0].stacktrace.frames[0]).toEqual({ filename: at('/assessments'), lineno: 3, colno: 7, in_app: true });
  });

  test('page leave: the page before', () => {
    const { properties: p } = clean(event('$pageleave', { $current_url: topic, $pathname: '/anxiety-treatment', $prev_pageview_pathname: '/assessments/dass-21', $prev_pageview_duration: 4.5 }));
    expect(p).toEqual({ $current_url: at('/topic?utm_source=google'), $pathname: '/topic', $prev_pageview_pathname: '/assessments', $prev_pageview_duration: 4.5 });
  });

  test('the first page and the session\'s first page, in $set_once and in the properties', () => {
    const first = {
      $initial_current_url: topic, $initial_pathname: '/anxiety-treatment', $initial_referrer: topic, $initial_utm_term: 'panic', $initial_utm_content: 'panic', $initial_ph_keyword: 'panic',
      $session_entry_url: dass, $session_entry_pathname: '/assessments/dass-21', $session_entry_referrer: topic, $session_entry_utm_term: 'panic', $session_entry_utm_source: 'google',
    };
    const kept = {
      $initial_current_url: at('/topic?utm_source=google'), $initial_pathname: '/topic', $initial_referrer: 'https://koott.in',
      $session_entry_url: at('/assessments'), $session_entry_pathname: '/assessments', $session_entry_referrer: 'https://koott.in', $session_entry_utm_source: 'google',
    };
    const out = clean({ event: '$pageview', properties: { ...first, $set: { $current_url: dass, name: 'Aswathy' } }, $set_once: { ...first, email: 'aswathy@e2e.test' } });
    expect(out.$set_once).toEqual(kept);
    expect(out.properties).toEqual({ ...kept, $set: { $current_url: at('/assessments') } });
  });

  test('clicks: the link that was pressed', () => {
    const { properties: p } = clean(event('$autocapture', {
      $current_url: at('/jobs'), $external_click_url: 'https://example.com/anxiety', $elements_chain: 'a.k:attr__href="/anxiety-treatment"href="/anxiety-treatment"nth-child="1"',
      $elements: [{ tag_name: 'a', attr__href: '/anxiety-treatment', nth_child: 1 }],
    }));
    expect(p.$external_click_url).toBe('https://example.com/topic');
    expect(p.$elements).toEqual([{ tag_name: 'a', attr__href: '/topic', nth_child: 1 }]);
    expect(p.$elements_chain).toBe('a.k:attr__href="/topic"href="/topic"nth-child="1"');
  });

  test('an address as a key, a shape nobody has seen yet, and what is no address stays', () => {
    const time = new Date(0);
    const out = clean({ event: 'any', timestamp: time, uuid: 'u1', properties: { later: { [topic]: { deep: [{ seen: dass, title: 'DASS-21' }] } }, $referrer: '$direct', $session_entry_referrer: '$direct', $host: 'koott.in', n: 0, no: false, nil: null } });
    expect(out).toEqual({ event: 'any', timestamp: time, uuid: 'u1', properties: { later: { [at('/topic?utm_source=google')]: { deep: [{ seen: at('/assessments') }] } }, $referrer: '$direct', $session_entry_referrer: '$direct', $host: 'koott.in', n: 0, no: false, nil: null } });
  });
});
