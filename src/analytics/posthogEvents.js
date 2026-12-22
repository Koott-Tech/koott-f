/**
 * What PostHog may be told (PostHogProvider's before_send; every event passes here).
 *
 * Nothing that identifies a page's condition or a person leaves: URLs are redacted
 * (condition pages → /topic), page titles dropped. Element text is masked in the provider.
 *
 * On the public assessments (story 5.1) that is not enough: a click's place in the page, or
 * on the screen, tells which answer was chosen. No click event leaves those pages, and no
 * heatmap points taken on them, even when they are sent later from another page.
 */
import { redactPath, redactUrl } from './redact';

const CLICKS = ['$autocapture', '$rageclick', '$dead_click', '$copy_autocapture'];

/** A URL or path of one of the three assessments with answers on it. */
export function isAnswerPage(address) {
  try {
    return /^\/assessments\/(big-five|dass-21|kalyana-raman)\/?$/i.test(new URL(address, 'http://x').pathname);
  } catch { return false; }
}

export function redactPostHogEvent(event) {
  if (!event?.properties) return event;
  const p = event.properties;
  if (CLICKS.includes(event.event) && isAnswerPage(p.$current_url || p.$pathname || window.location.href)) return null;
  if (p.$heatmap_data) {
    // Keyed by page address: redacted like every other URL, so two condition pages become one key.
    const points = {};
    Object.entries(p.$heatmap_data).filter(([url]) => !isAnswerPage(url)).forEach(([url, list]) => {
      const key = redactUrl(url);
      points[key] = (points[key] || []).concat(list);
    });
    if (!Object.keys(points).length) return null;
    p.$heatmap_data = points;
  }
  ['$current_url', '$initial_current_url', '$prev_pageview_url'].forEach((k) => { if (p[k]) p[k] = redactUrl(p[k]); });
  ['$pathname', '$initial_pathname', '$prev_pageview_pathname'].forEach((k) => { if (p[k]) p[k] = redactPath(p[k]); });
  ['$referrer', '$initial_referrer'].forEach((k) => {
    if (p[k] && p[k] !== '$direct') { try { p[k] = new URL(p[k]).origin; } catch { delete p[k]; } }
  });
  delete p.title;
  delete p.$title;
  if (event.$set) { delete event.$set.email; delete event.$set.name; }
  if (event.$set_once) { delete event.$set_once.email; delete event.$set_once.name; }
  return event;
}
