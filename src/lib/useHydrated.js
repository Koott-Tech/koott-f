/**
 * False in the server HTML and while React hydrates it, true from the render
 * right after (and at once for a component first mounted in the browser).
 *
 * For anything read from the visitor's clock or time zone ("Today, 4:00 PM",
 * "in 16 min", the next four days): the server's clock and zone are not the
 * browser's (a UTC server, an ISR page built minutes or hours ago), and text
 * that differs between the server HTML and the first browser render does not
 * hydrate (React error #418). Render a same-size placeholder while this is
 * false, the clock-dependent text once it is true. The same pattern as the
 * profile's day strip (features/profile TherapistProfile, readClock).
 */

import { useSyncExternalStore } from 'react';

const noSubscribe = () => () => {};
const inBrowser = () => true;
const onServer = () => false;

export function useHydrated() {
  return useSyncExternalStore(noSubscribe, inBrowser, onServer);
}
