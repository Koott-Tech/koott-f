/**
 * ArticleBody (sections, story 6.1): long-form text in the reading column, as
 * the Phase 1 `.prose` draws it (blog-post.html, job.html): h2 600 24/32, h3
 * 600 18/24, paragraphs and lists 16/26 in the body text colour.
 *
 *   <ArticleBody blocks={[
 *     { type: 'h2', text: '1. Refunds' },
 *     { type: 'p', text: '…' },
 *     { type: 'ul', items: ['…', '…'] },
 *   ]} />
 *
 * Block types: h2, h3, p, ul. Text only (no HTML is read). A server component.
 */
import clsx from 'clsx';
import styles from './ArticleBody.module.css';

function Block({ block }) {
  switch (block?.type) {
    case 'h2': return <h2>{block.text}</h2>;
    case 'h3': return <h3>{block.text}</h3>;
    case 'p': return <p>{block.text}</p>;
    case 'ul': return <ul>{(block.items || []).map((item, i) => <li key={`li-${i}`}>{item}</li>)}</ul>;
    default: return null;
  }
}

export function ArticleBody({ blocks = [], className }) {
  return (
    <div className={clsx(styles.prose, className)}>
      {blocks.map((block, i) => <Block key={`b-${i}`} block={block} />)}
    </div>
  );
}

export default ArticleBody;
