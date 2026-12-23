'use client';

/**
 * Takes the white loader off a page whose <head> script never ran (app/layout.js). Next sends a
 * page that ends in notFound() or an error while it is drawn for one request as an empty shell
 * and lets the browser draw it, and a script React adds there does not run: the 404 or the error
 * screen stayed under the loader for good (story 2.4). Away from Home that script always marks
 * <html>, so without the mark this does what it would have done.
 */
import { useLayoutEffect } from 'react';

export default function LoaderRelease() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (window.location.pathname === '/' || root.classList.contains('no-loader')) return;
    root.classList.add('no-loader', 'splash-done');
    document.body.classList.add('loaded');
  }, []);
  return null;
}
