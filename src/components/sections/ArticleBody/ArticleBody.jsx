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
 *
 * `look="article"` is a blog post's body on the 12 Dec design (Figma
 * 10312:11514, story 6.2): blocks 16 apart, paragraphs 16/24, h2 24/30 with 20
 * above, links in the brand text colour, and the post's own blocks (lib/blog/
 * blocks): `p`, list items and quotes may carry `parts` (text and { text, href }
 * links) instead of `text`; `ol`, `img`, `quote`, and the styled ones
 * `pull_quote` (segments, `accent` ones in amber; `lines`, several segment lists, one card), `checklist` (numbered titled
 * items), `tips` (cards, the last lime) and `disclaimer`. An h2 with `id` is a
 * contents-list anchor. `html` (already sanitised, lib/sanitizeHtml) is drawn
 * in the same look instead of blocks: a post written in the editor.
 */
import Link from 'next/link';
import clsx from 'clsx';
import styles from './ArticleBody.module.css';

/** Text and { text, href } links, as lib/blog/blocks's inlineParts gives them. */
function Inline({ parts, text }) {
  if (!Array.isArray(parts)) return text ?? null;
  return parts.map((p, i) => {
    if (typeof p === 'string') return p;
    const key = `a-${i}`;
    if (/^https?:/i.test(p.href)) return <a key={key} href={p.href} target="_blank" rel="noopener noreferrer">{p.text}</a>;
    if (/^(mailto:|tel:|#)/i.test(p.href)) return <a key={key} href={p.href}>{p.text}</a>;
    return <Link key={key} href={p.href}>{p.text}</Link>;
  });
}

const itemParts = (item) => (Array.isArray(item) ? { parts: item } : { text: item });

function Block({ block }) {
  switch (block?.type) {
    case 'h2': return <h2 id={block.id}>{block.text}</h2>;
    case 'h3': return <h3>{block.text}</h3>;
    case 'p': return <p><Inline parts={block.parts} text={block.text} /></p>;
    case 'ul': return <ul>{(block.items || []).map((item, i) => <li key={`li-${i}`}><Inline {...itemParts(item)} /></li>)}</ul>;
    case 'ol': return <ol>{(block.items || []).map((item, i) => <li key={`li-${i}`}><Inline {...itemParts(item)} /></li>)}</ol>;
    case 'img': return (
      <figure>
        <img src={block.src} alt={block.alt || ''} loading="lazy" />
        {block.caption ? <figcaption>{block.caption}</figcaption> : null}
      </figure>
    );
    case 'quote': return (
      <blockquote>
        <p><Inline parts={block.parts} text={block.text} /></p>
        {block.cite ? <cite>{block.cite}</cite> : null}
      </blockquote>
    );
    case 'pull_quote': return (
      <blockquote className={styles.pullQuote}>
        {(block.lines || [block.segments || []]).map((line, n) => (
          <p key={`l-${n}`}>{line.map((s, i) => (s.accent ? <span key={`s-${i}`} className={styles.accent}>{s.text}</span> : s.text))}</p>
        ))}
      </blockquote>
    );
    case 'checklist': return (
      <ol className={styles.checklist}>
        {(block.items || []).map((it, i) => (
          <li key={`c-${i}`}>
            <span className={styles.number} aria-hidden="true">{i + 1}</span>
            <span className={styles.itemText}>
              {it.title ? <span className={styles.itemTitle}>{it.title}</span> : null}
              {it.text ? <span className={styles.itemLine}>{it.text}</span> : null}
            </span>
          </li>
        ))}
      </ol>
    );
    case 'tips': return (
      <ul className={styles.tips}>
        {(block.items || []).map((it, i) => (
          <li key={`t-${i}`} className={styles.tip}>
            {it.title ? <span className={styles.itemTitle}>{it.title}</span> : null}
            {it.text ? <span className={styles.tipLine}>{it.text}</span> : null}
          </li>
        ))}
      </ul>
    );
    case 'disclaimer': return <p className={styles.disclaimer}>{block.text}</p>;
    default: return null;
  }
}

export function ArticleBody({ blocks = [], html, look, className }) {
  const cls = clsx(look === 'article' ? styles.article : styles.prose, className);
  if (typeof html === 'string') {
    // `html` is sanitised by lib/sanitizeHtml (the allow-list) before it gets here.
    return <div className={cls} dangerouslySetInnerHTML={{ __html: html }} />;
  }
  return (
    <div className={cls}>
      {blocks.map((block, i) => <Block key={`b-${i}`} block={block} />)}
    </div>
  );
}

export default ArticleBody;
