/**
 * /faq's body (story 6.1): PageHead with the page's h1 and line, then the
 * questions on FaqSection (the 12 Dec FAQ rows), in the reading column. Props
 * only: app/faq/page.js reads the published `site_faq` on the server and
 * passes faqFromStored's copy; the Pages editor previews the same part.
 *
 *   <FaqPage content={faqFromStored(stored)} />
 */
import { FaqSection } from '@/components/sections/FaqSection';
import { PageHead } from '@/components/sections/PageHead';
import { FAQ_DEFAULTS } from '@/data/faqContent';
import styles from './FaqPage.module.css';

export function FaqPage({ content = FAQ_DEFAULTS }) {
  const { intro, items } = content;
  return (
    <div className={styles.root} data-k-skin="dec12">
      <PageHead title={intro.title} lead={intro.lead} />
      <FaqSection title={null} label={intro.title} items={items} className={styles.faq} />
    </div>
  );
}

export default FaqPage;
