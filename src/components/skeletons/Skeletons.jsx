/**
 * Skeleton screens for the client 2.0 pages. Only the home page has a preloader;
 * everywhere else the page's own shape shows straight away, in grey, while its data
 * loads. Built on the shared `.km-skeleton` pulse (app/motion.css), which stops
 * under reduced motion. Server-safe: no hooks, no client code.
 */

import { ViewTransition } from 'react';

const Bone = ({ w = '100%', h = 14, r = 8, style }) => (
  <span className="km-skeleton" aria-hidden="true" style={{ display: 'block', width: w, height: h, borderRadius: r, flex: 'none', ...style }} />
);

const Busy = ({ label, children, style }) => (
  <div role="status" aria-live="polite" aria-busy="true" style={style}>
    <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{label}</span>
    {children}
  </div>
);

/**
 * A route's loading.js skeleton (D7a, MO2 gap 4). When the page's content
 * arrives, the skeleton fades out over it (::view-transition-old(.k-skeleton) in
 * app/motion.css) instead of vanishing: the one dissolves into the other.
 * default="none": it never animates on its own otherwise (it arrives as part of
 * the page's own fade).
 */
export function RouteSkeleton({ children }) {
  return <ViewTransition exit="k-skeleton" default="none">{children}</ViewTransition>;
}

/** One home therapist card (composites/TherapistCard), 362 wide. */
export function CardSkeleton() {
  return (
    <div style={{ width: '100%', maxWidth: 362, padding: 14, borderRadius: 24, border: '1px solid #EEF1EF', background: '#fff', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <Bone w={80} h={80} r={9999} />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Bone w="70%" h={18} />
          <Bone w="50%" h={14} />
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <Bone w={72} h={26} r={9999} /><Bone w={90} h={26} r={9999} /><Bone w={64} h={26} r={9999} />
      </div>
      <div style={{ display: 'flex', gap: 6 }}>
        <Bone h={52} /><Bone h={52} /><Bone h={52} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '50%' }}>
          <Bone w="60%" h={12} /><Bone w="80%" h={18} />
        </div>
        <Bone w={104} h={40} r={9999} />
      </div>
    </div>
  );
}

export function CardListSkeleton({ count = 3 }) {
  return (
    <Busy label="Loading therapists" style={{ display: 'contents' }}>
      {Array.from({ length: count }, (_, i) => <CardSkeleton key={i} />)}
    </Busy>
  );
}

/* The therapist profile's skeleton lives with the profile (features/profile/ProfileSkeleton, D11.10). */

/** Account / My sessions: greeting, a session card, a list. */
export function AccountSkeleton() {
  return (
    <Busy label="Loading your account" style={{ maxWidth: 560, margin: '0 auto', padding: '24px 16px 80px' }}>
      <Bone w={180} h={28} />
      <Bone w={240} h={16} style={{ marginTop: 10 }} />
      <Bone h={180} r={24} style={{ marginTop: 28 }} />
      <Bone w={140} h={20} style={{ marginTop: 36 }} />
      {[0, 1, 2].map((i) => (
        <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 18 }}>
          <Bone w={48} h={48} r={14} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}><Bone w="70%" h={14} /><Bone w="45%" h={12} /></div>
        </div>
      ))}
    </Busy>
  );
}

/** A booking step: title, a few option cards, a bottom button. */
export function BookingSkeleton() {
  return (
    <Busy label="Loading booking" style={{ maxWidth: 480, margin: '0 auto', padding: '16px 16px 120px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Bone w={40} h={40} r={9999} />
        <Bone w={120} h={18} />
      </div>
      <Bone w="65%" h={26} style={{ marginTop: 28 }} />
      <Bone w="45%" h={14} style={{ marginTop: 10 }} />
      {[0, 1, 2].map((i) => <Bone key={i} h={76} r={16} style={{ marginTop: 16 }} />)}
      <Bone h={52} r={9999} style={{ marginTop: 40 }} />
    </Busy>
  );
}
