/** /service-page/<slug> opened with a query: as ../../book/[slug]/page.js says. */
import { connection } from 'next/server';
import ServicePage from '@/app/service-page/[slug]/page';

export { generateMetadata } from '@/app/service-page/[slug]/page';

export default async function ServicePageWithQuery(props) {
  await connection();
  return <ServicePage {...props} />;
}
