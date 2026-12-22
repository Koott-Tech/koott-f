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
