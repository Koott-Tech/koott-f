'use client';

/**
 * "Find a therapist for X" on a condition page. A profile chip links here with the
 * exact wording that therapist used (?from=), and the listing filters on that exact
 * text, so it is passed through; opened directly, the page's own title is used.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function ConditionCta({ title }) {
  const [from, setFrom] = useState('');
  useEffect(() => {
    try { setFrom((new URLSearchParams(window.location.search).get('from') || '').trim()); } catch { /* no URL */ }
  }, []);
  const concern = from || title;
  return (
    <Link className="cnd-cta" href={`/book-malayali-psychologists?concern=${encodeURIComponent(concern)}`}>
      Find a therapist for {title.charAt(0).toLowerCase() + title.slice(1)}
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3.33 8h9.34M8 12.67 12.67 8 8 3.33" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </Link>
  );
}
