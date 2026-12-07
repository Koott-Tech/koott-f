import { redirect } from 'next/navigation';

// Admin → Today became Home (admin redesign S3.3): its queue is the top of
// /admin. Old links land there with their query kept. Operations keep their
// own Today at /operations.
export default async function AdminTodayRedirect({ searchParams }) {
  const params = (await searchParams) ?? {};
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const v of Array.isArray(value) ? value : [value]) if (v != null) qs.append(key, v);
  }
  const search = qs.toString();
  redirect(search ? `/admin?${search}` : '/admin');
}
