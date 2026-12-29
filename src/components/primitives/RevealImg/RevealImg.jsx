'use client';

/**
 * A picture that fades in when it has downloaded, instead of popping or drawing
 * itself in strips. One already in the browser's cache is simply there. The
 * server's HTML never hides it (no script, or a slow one, still shows the picture).
 * Written straight onto the element: loading a picture re-renders nothing.
 */

import { useEffect, useLayoutEffect, useRef } from 'react';
import clsx from 'clsx';
import styles from './RevealImg.module.css';

/* useLayoutEffect warns during the server render; it only has work in the browser. */
const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function RevealImg({ src, alt = '', className, ...rest }) {
  const ref = useRef(null);
  useBrowserLayoutEffect(() => {
    const el = ref.current;
    if (!el || el.complete) return undefined;
    const done = () => { delete el.dataset.loading; };
    el.dataset.loading = '';
    el.addEventListener('load', done);
    el.addEventListener('error', done);
    return () => {
      el.removeEventListener('load', done);
      el.removeEventListener('error', done);
      done();
    };
  }, [src]);
  // eslint-disable-next-line @next/next/no-img-element -- drawn as is: the callers pass sized, ready-made files
  return <img ref={ref} src={src} alt={alt} className={clsx(styles.reveal, className)} {...rest} />;
}

export default RevealImg;
