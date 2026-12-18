'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import BoardRoot from '@/components/admin/BoardRoot';
import { Spinner } from '@/components/board/base/spinner/spinner';
import { toast } from '@/components/board/base/toast/toast';
import { useAuth } from '@/contexts/AuthContext';

/**
 * A page builder's create or edit screen (story 16.3c): who may open it, the
 * page it loads, and what a save does, as the old app pages had them. The app
 * pages pass their calls and words; the builder is drawn by `children`:
 *
 *   children({ row, onSubmit, onCancel, loading })
 *
 * Props:
 *   id         the page to edit (none for a new page)
 *   roles      who may open it (anyone else signed in goes to /profile;
 *              anyone signed out to /)
 *   listHref   where Cancel and a save go
 *   api        { get(id), create(data), update(id, data) }
 *   words      { loading, createFailed, createError, updateFailed,
 *                updateError, fetchFailed, fetchError }
 *
 * Today's pages put a failed call's words in a red box above the builder
 * (where its full-screen overlay hid them); here they come as an error toast.
 * As before, a page that fails to load still opens the builder, empty.
 */

const SHELL_HEIGHT = 'h-[calc(100dvh-8rem-env(safe-area-inset-bottom))] lg:h-[calc(100dvh-4rem)]';

export default function BuilderPage({ id, roles, listHref, api, words, children }) {
  const { isAuthenticated, hasAnyRole, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const isEdit = Boolean(id);
  const [row, setRow] = useState(null);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const allowed = !authLoading && isAuthenticated() && hasAnyRole(roles);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated()) {
      router.push('/');
      return;
    }
    if (!hasAnyRole(roles)) {
      router.push('/profile');
      return;
    }
    if (!isEdit) return;
    let live = true;
    (async () => {
      try {
        setLoading(true);
        const res = await api.get(id);
        if (!live) return;
        if (res?.success) setRow(res.data || res.message || res);
        else toast.error(res?.message || words.fetchFailed);
      } catch {
        if (live) toast.error(words.fetchError);
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => {
      live = false;
    };
    // The calls and words are the app page's constants.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, id]);

  const onSubmit = async (data) => {
    try {
      setSaving(true);
      const res = isEdit ? await api.update(id, data) : await api.create(data);
      if (res?.success) router.push(listHref);
      else toast.error(res?.message || (isEdit ? words.updateFailed : words.createFailed));
    } catch {
      toast.error(isEdit ? words.updateError : words.createError);
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loading) {
    return (
      <BoardRoot toaster={false} className={`flex ${SHELL_HEIGHT} items-center justify-center bg-background-secondary-default`}>
        <div className="flex flex-col items-center gap-4">
          <Spinner size="lg" aria-label={words.loading} />
          <p className="text-body-regular text-text-secondary">{words.loading}</p>
        </div>
      </BoardRoot>
    );
  }
  if (!allowed) return null;

  return children({ row, onSubmit, onCancel: () => router.push(listHref), loading: saving });
}
