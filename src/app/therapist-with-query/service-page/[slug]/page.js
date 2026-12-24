/** /service-page/<slug> opened with a query: as ../../book/[slug]/page.js says. */
import { connection } from 'next/server';
import ServicePage, { generateMetadata as metadataOf } from '@/app/service-page/[slug]/page';
import { searchOf } from '@/lib/searchOf';

/** An old name's redirect takes the query along. */
const withSearch = async (props) => ({ ...props, search: searchOf(await props.searchParams) });

export const generateMetadata = async (props) => metadataOf(await withSearch(props));

export default async function ServicePageWithQuery(props) {
  await connection();
  return <ServicePage {...await withSearch(props)} />;
}
