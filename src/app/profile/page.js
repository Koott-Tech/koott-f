"use client";

/**
 * The client's account page — the "Account · A · One page" screen (features/account,
 * story 3.5).
 *
 * It used to redirect straight to /profile/sessions. The ?tab= links that other pages
 * still send (tab=receipts, tab=contact…) keep working and redirect as before; only the
 * plain /profile now shows the account screen.
 */

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Account from "@/components/features/account/Account";
import AccountFrame from "./AccountFrame";

import { profileTabPath } from "@/lib/clientJourney";

function ProfileHome() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // An unknown ?tab= gives '' and just shows Account (no 404).
  const [redirecting, setRedirecting] = useState(() => !!profileTabPath(searchParams));

  useEffect(() => {
    const path = profileTabPath(searchParams);
    if (!path) { setRedirecting(false); return; }
    setRedirecting(true);
    router.replace(path);
  }, [router, searchParams]);

  // While a ?tab= link redirects, the profile shell's loader is already on screen.
  if (redirecting) return null;
  return <Account />;
}

// The area's own page, so it wears its frame here rather than in a layout (story
// 2.1): its own hero below 768, the wide shell.
export default function ProfilePage() {
  return (
    <AccountFrame wide whatsapp={false}>
      <Suspense fallback={null}>
        <ProfileHome />
      </Suspense>
    </AccountFrame>
  );
}
