import { redirect } from 'next/navigation';

// The admin Client timeline moved into the client drawer (admin redesign
// S3.2). Old links land on Clients; ?client=<id> (a users.id, as the old page
// took it) is the drawer's own URL key, so it opens that client's drawer.
// /operations/timeline keeps the old page for Operations.
export default async function AdminTimelineRedirect({ searchParams }) {
  const { client } = (await searchParams) ?? {};
  const id = Array.isArray(client) ? client[0] : client;
  redirect(id ? `/admin/users?client=${encodeURIComponent(id)}` : '/admin/users');
}
