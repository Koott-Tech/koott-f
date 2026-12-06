import { notFound } from 'next/navigation';
import '@/styles/board/admin.css';
import BoardKit from '@/components/admin/BoardKit';

// Development only: the BoardUI kit without signing in, for working on the
// admin theme locally. Production builds answer 404 here; use /admin/kit.
export const metadata = { title: 'BoardUI kit (dev)', robots: { index: false } };

export default function BoardKitDevPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <BoardKit />;
}
