'use client';

/**
 * /tasks/open?id=<task> — the link in task emails. Sends the person to the Tasks page of
 * their own dashboard with that task open (or to the staff login first).
 */
import { useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { TASKS_PATH_BY_ROLE } from '@/lib/staffRoles';

export default function OpenTask() {
  const { user, isAuthenticated, isLoading, isConfirming } = useAuth();
  useEffect(() => {
    // A kept profile is confirmed with koott-b first (story 10.3): its role picks the page.
    if (isLoading || isConfirming) return;
    const id = new URLSearchParams(window.location.search).get('id') || '';
    if (!isAuthenticated()) {
      window.location.replace(`/?login=1&next=${encodeURIComponent(`/tasks/open?id=${id}`)}`);
      return;
    }
    const path = TASKS_PATH_BY_ROLE[user?.role];
    window.location.replace(path ? `${path}?task=${encodeURIComponent(id)}` : '/');
  }, [isLoading, isConfirming, isAuthenticated, user]);
  return <div style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', color: '#6A776E', fontFamily: 'system-ui' }}>Opening the task…</div>;
}
