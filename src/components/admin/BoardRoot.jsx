'use client';

import { useCallback, useRef } from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';
import { Toaster } from '@/components/board/base/toast/toast';

// The element that holds BoardUI screens. It carries .board-root (Figtree, the
// Koott tokens, and the reset of the site's forced heading and paragraph type;
// see src/styles/board/koott-theme.css), and it is where React Aria puts
// overlays. Without that, modals, drawers, popovers and toasts are placed in
// <body>, outside .board-root, and pick up the public site's type.
//
// It also mounts BoardUI's <Toaster />, so toast() (and useUndoable's Undo
// toasts) show on every admin screen. When BoardRoots nest, only one Toaster
// draws the stack (the rest stand by); toaster={false} leaves it out.
export default function BoardRoot({ className = '', toaster = true, children, ...props }) {
  const ref = useRef(null);
  const getContainer = useCallback(() => ref.current, []);
  return (
    <div ref={ref} className={`board-root ${className}`.trim()} {...props}>
      <UNSAFE_PortalProvider getContainer={getContainer}>
        {children}
        {toaster ? <Toaster /> : null}
      </UNSAFE_PortalProvider>
    </div>
  );
}
