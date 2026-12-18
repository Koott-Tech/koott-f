'use client';

/**
 * A server read that failed (story 6.2: the hub's latest posts, a category's,
 * an author's): the error line with Try again, which asks the server for the
 * page again (router.refresh) without a reload. `skeleton` (story 6.3): what
 * shows while it asks again (the post rows by default).
 */
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { StateBlock } from '@/components/composites/StateBlock';
import { PostListSkeleton } from '@/components/sections/PostList';

export function RetryRead({ skeleton }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <StateBlock
      state={pending ? 'loading' : 'error'}
      skeleton={skeleton ?? <PostListSkeleton count={4} />}
      onRetry={() => start(() => router.refresh())}
    />
  );
}

export default RetryRead;
