/**
 * LegalLayout (templates, story 6.1): a legal page (privacy, terms, refunds,
 * the therapy agreement) in the reading column: PageHead with the page's h1,
 * then ArticleBody with its words. The route wraps it in
 * `<PageShell frame="reading">` (720 wide, under the header).
 *
 *   <LegalLayout page={PRIVACY_POLICY} />      { title, blocks } from data/legal
 *
 * A server component.
 */
import { ArticleBody } from '@/components/sections/ArticleBody';
import { PageHead } from '@/components/sections/PageHead';
import styles from './LegalLayout.module.css';

export function LegalLayout({ page }) {
  return (
    <div className={styles.root} data-k-skin="dec12">
      <PageHead title={page.title} />
      <ArticleBody blocks={page.blocks} className={styles.body} />
    </div>
  );
}

export default LegalLayout;
