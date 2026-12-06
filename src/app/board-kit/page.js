import { notFound } from 'next/navigation';
import '@/styles/board/admin.css';
import BoardKit from '@/components/admin/BoardKit';

// Development only: the BoardUI kit without signing in, for working on the
// admin theme locally. Production builds answer 404 here; use /admin/kit.
//
// The title is a <title> element, not a `metadata` export: on Next 15.5 a
// page-level metadata export changes the server tree, so React Aria's ids
// (labels, descriptions) no longer match on hydration.
export default function BoardKitDevPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <>
      <title>BoardUI kit (dev) | Koott</title>
      <BoardKit />
    </>
  );
}
