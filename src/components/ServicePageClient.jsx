'use client';

/**
 * /service-page/<slug> — the therapist profile, at the same URL koott.in uses.
 *
 * The layout is the Koott 2.0 Figma screen "Profile v3" (7858:80652); the measurements
 * live in profile2/profile2.css.js. (The previous page, a clone of koott.in, is still in
 * the repository as TherapistProfile.jsx.) The record is matched out of
 * /api/public/psychologists on a slug derived from the name, so no new backend
 * route is needed. "Book Now" hands off to the app's existing booking flow.
 * (app/service-page/[slug]/page.js 404s unknown slugs before this renders.)
 */

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { therapistSlug } from '@/components/TherapistProfile';
import TherapistProfile2 from '@/components/profile2/TherapistProfile2';
import LogoLoader from '@/components/LogoLoader';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';

export default function ServicePageClient() {
  const { slug } = useParams();
  const [state, setState] = useState({ status: 'loading', therapist: null });

  useEffect(() => {
    let off = false;
    (async () => {
      try {
        const res = await fetch(`${API}/public/psychologists`);
        if (!res.ok) throw new Error(`api ${res.status}`);
        const json = await res.json();
        const d = json?.data ?? json?.message ?? json;
        const list = d?.psychologists || (Array.isArray(d) ? d : []);
        const found = list.find((t) => therapistSlug(t) === slug)
          // Wix slugs sometimes carry a middle name the record does not.
          || list.find((t) => therapistSlug(t).startsWith(String(slug).split('-')[0]));
        if (!off) setState({ status: found ? 'ready' : 'missing', therapist: found || null });
      } catch (_) {
        if (!off) setState({ status: 'error', therapist: null });
      }
    })();
    return () => { off = true; };
  }, [slug]);

  if (state.status === 'ready') {
    return (
      // Header.jsx is fixed and reserves no space of its own. On a phone there is no
      // site header here (ownHeaderPaths), so no room is kept and the tabs stick at 0.
      <div className="spc-own" style={{ paddingTop: 63 }}>
        <style>{'@media (max-width:767px){.spc-own{padding-top:0!important}.spc-own .tpf{--tpf-top:0px}}'}</style>
        <TherapistProfile2
          therapist={state.therapist}
          bookHref={`/book/${slug}`}
        />
      </div>
    );
  }

  return (
    // While loading, stay taller than the screen so the footer never shows and then
    // jumps down when the profile arrives.
    <div style={{
      paddingTop: 63, boxSizing: 'border-box',
      minHeight: state.status === 'loading' ? 'calc(100vh + 160px)' : '100vh',
    }}>
      {/* The site's logo loader covers the wait instead of a line of text. */}
      <LogoLoader active={state.status === 'loading'} />
      <div style={{
        maxWidth: 720, margin: '0 auto', padding: '120px 24px', textAlign: 'center',
        fontFamily: 'Inter, system-ui, sans-serif', color: '#100E0E',
      }}
      >
        {state.status === 'missing' && <p>We could not find that therapist.</p>}
        {state.status === 'error' && <p>We could not load this profile just now. Please try again.</p>}
      </div>
    </div>
  );
}
