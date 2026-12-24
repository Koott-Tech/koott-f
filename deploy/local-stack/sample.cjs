/**
 * The made-up people of the stack on this Mac, run inside koott-b's image (compose.yaml, `sample`):
 * four therapists with a price and three weeks of free hours, and one admin. Run again it adds only
 * what is missing, so the free hours always reach three weeks from today; nothing is changed back.
 *
 * It also writes the address the worker calls when a therapist changes, as koott-b's
 * scripts/setListingWebhook.js does, which is not in koott-b's image. Without it an edit shows on
 * the site only when the five minutes of its cache are over.
 */
const { Client } = require('/app/node_modules/pg');
const bcrypt = require('/app/node_modules/bcryptjs');

const NAMES = ['Asha', 'Bina', 'Devi', 'Esha'];
const DAYS = 21;
const id = (kind, n) => `00000000-0000-4000-8000-${kind}${String(n).padStart(8, '0')}`;
const hours = Array.from({ length: 11 }, (_, i) => `${((i + 8) % 12) + 1}:00 ${i < 3 ? 'AM' : 'PM'}`); // 9 AM to 7 PM
const day = (plus) => new Date(Date.now() + 330 * 60000 + plus * 864e5).toISOString().slice(0, 10); // India's

async function main() {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const add = (table, row) => db.query(`insert into ${table} (${Object.keys(row)}) values (${Object.keys(row).map((_, i) => `$${i + 1}`)}) on conflict do nothing`,
    Object.values(row).map((v) => (Array.isArray(v) ? JSON.stringify(v) : v)));
  for (const [n, first] of NAMES.entries()) {
    const therapist = id('aaaa', n);
    await add('psychologists', { id: therapist, first_name: first, last_name: 'Sample', email: `${first.toLowerCase()}@example.test`, password_hash: 'x', designation: 'Counselling Psychologist',
      description: 'A made-up therapist for the stack on this Mac.', individual_session_price: 1500, is_active: true, shown_on_site: true, slug: `${first.toLowerCase()}-sample`, display_order: n + 1 });
    await add('packages', { id: id('bbbb', n), psychologist_id: therapist, name: 'Single session', package_type: 'individual', session_count: 1, price: 1500, is_active: true });
    for (let d = 1; d <= DAYS; d += 1) await add('availability', { psychologist_id: therapist, date: day(d), time_slots: hours });
  }
  const admin = id('cccc', 0);
  if (!(await db.query('select 1 from users where id = $1', [admin])).rowCount) {
    await add('users', { id: admin, email: 'admin@example.test', role: 'admin', password_hash: await bcrypt.hash(process.env.SAMPLE_PASSWORD, 10), name: 'Made Up Admin' });
  }
  await db.query(`insert into internal_webhooks (name, url, secret, updated_at) values ('listing_changed', $1, $2, now())
    on conflict (name) do update set url = excluded.url, secret = excluded.secret, updated_at = excluded.updated_at`,
  ['http://api:5001/api/internal/listing-changed', process.env.LISTING_WEBHOOK_SECRET]);
  await db.end();
  process.stdout.write(`${NAMES.length} made-up therapists with free hours until ${day(DAYS)}, and one admin.\n`);
}

main().catch((e) => { process.stderr.write(`${e.message}\n`); process.exit(1); });
