/**
 * /book/<slug> opened with a query (?package=, ?resume=1, an ad's own), shown under that
 * address by src/proxy.js: the public page, drawn for this request and kept nowhere.
 *
 * The kept page must never be drawn for such a request: Next writes the address it was asked
 * for, query included, into the copy it keeps and gives that to every later visitor (story
 * 2.4), also when the proxy hands it on without the query.
 */
import { connection } from 'next/server';
import BookPage from '@/app/book/[slug]/page';

export default async function BookPageWithQuery(props) {
  await connection();
  return <BookPage {...props} />;
}
