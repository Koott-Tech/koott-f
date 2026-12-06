'use client';

import { useCallback, useRef } from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';

// The element that holds BoardUI screens. It carries .board-root (Figtree, the
// Koott tokens, and the reset of the site's forced heading and paragraph type;
// see src/styles/board/koott-theme.css), and it is where React Aria puts
// overlays. Without that, modals, drawers, popovers and toasts are placed in
// <body>, outside .board-root, and pick up the public site's type.
export default function BoardRoot({ className = '', children, ...props }) {
  const ref = useRef(null);
  const getContainer = useCallback(() => ref.current, []);
  return (
    <div ref={ref} className={`board-root ${className}`.trim()} {...props}>
      <UNSAFE_PortalProvider getContainer={getContainer}>{children}</UNSAFE_PortalProvider>
    </div>
  );
}
