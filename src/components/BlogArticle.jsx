'use client';

/**
 * BlogArticle — port of a koott.in/post/<slug> article page.
 *
 * Measured off the live page (article column 740 wide, no category bar):
 *   author row    32px photo + avenir 14/21 "author · date · N min read"
 *   title         brandon-grot-w01-light 40/50/400  → Poppins stands in
 *   cover         740x416 (16:9), 34px under the title
 *   body          avenir 18/27/400
 *   h2            brandon-grot 28/35/400
 *   h3            brandon-grot 22/27/400
 *   list item     avenir 18/27/400, indented 27px, no space between items
 * Every block in the column is separated by a uniform 27px.
 *
 * Content is CMS-driven: it reads /api/blogs/slug/<slug> and only falls back to
 * data/blogSampleData.js while the CMS has no matching post. Pass `post` to
 * render a given post instead (the admin editor's preview) — `preview` drops
 * the space kept for the fixed site header.
 *
 * The body comes in one of three shapes, depending on which editor wrote it:
 *   - HTML in `content`          the current admin editor (DocumentStyleEditor)
 *   - `structured_content` blocks the older block editor (heading/paragraph/
 *                                 image/quote/spacer, inline [text](url) links)
 *                                 and the imported shape (h2/h3/quote/list)
 *   - markdown-ish `content`     imported posts: "## ", "### ", "> ", "- "
 */

import { useEffect, useState } from 'react';
import { publicApi } from '@/lib/api/public';
import { sizedImg } from '@/lib/imageSize';
import { looksLikeHtml, sanitizeHtml } from '@/lib/sanitizeHtml';
import { formatPostDate } from './BlogListing';

const SAFE_LINK = /^(https?:|mailto:|tel:|\/|#)/i;

/** "see [our guide](https://…) here" -> text and <a> nodes */
function withLinks(text, keyBase) {
  const out = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const href = /^www\./i.test(m[2]) ? `https://${m[2]}` : m[2];
    out.push(SAFE_LINK.test(href)
      ? <a key={`${keyBase}-${m.index}`} href={href}>{m[1]}</a>
      : m[1]);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const blockText = (b) => String(b?.text ?? b?.content ?? '');

function renderBlocks(blocks) {
  const out = [];
  blocks.forEach((b, i) => {
    const type = b?.type;
    const text = blockText(b);

    if (type === 'image') {
      const src = b.src || b.url;
      if (src && /^(https?:|\/)/i.test(src)) {
        out.push(
          <figure key={i} className="kba-fig">
            <img className="kba-img" src={src} alt={b.alt || ''} loading="lazy" />
            {b.caption && <figcaption className="kba-cap">{b.caption}</figcaption>}
          </figure>,
        );
      }
      return;
    }
    if (type === 'spacer') { out.push(<div key={i} className="kba-spacer" aria-hidden />); return; }
    if (type === 'link' && b.href) {
      out.push(
        <p key={i} className="kba-p">
          {SAFE_LINK.test(b.href) ? <a href={b.href}>{b.text || b.href}</a> : (b.text || b.href)}
        </p>,
      );
      return;
    }
    if ((type === 'list' || type === 'ul' || type === 'ol') && Array.isArray(b.items)) {
      const ordered = type === 'ol' || b.ordered;
      const Tag = ordered ? 'ol' : 'ul';
      out.push(
        <Tag key={i} className={ordered ? 'kba-ol' : 'kba-ul'}>
          {b.items.map((it, j) => <li key={j}>{withLinks(typeof it === 'string' ? it : blockText(it), `${i}-${j}`)}</li>)}
        </Tag>,
      );
      return;
    }
    if (!text) return;

    const level = type === 'heading' ? (Number(b.level) || 2) : (/^h[1-6]$/.test(type || '') ? Number(type[1]) : 0);
    if (level) {
      out.push(level <= 2
        ? <h2 key={i} className="kba-h2">{text}</h2>
        : <h3 key={i} className="kba-h3">{text}</h3>);
      return;
    }
    if (type === 'quote') {
      out.push(
        <blockquote key={i} className="kba-quote">
          <p>{withLinks(text, i)}</p>
          {b.author && <cite>— {b.author}</cite>}
        </blockquote>,
      );
      return;
    }
    out.push(<p key={i} className="kba-p">{withLinks(text, i)}</p>);
  });
  return out;
}

function renderMarkdownish(content) {
  const blocks = [];
  const lines = String(content || '').split('\n');
  let list = null;
  const flush = (key) => {
    if (list && list.length) blocks.push(<ul key={`ul-${key}`} className="kba-ul">{list}</ul>);
    list = null;
  };

  lines.forEach((raw, i) => {
    const line = raw.trim();
    // Imported posts put a blank line between bullets; that must not split one
    // list into a list per item — only a non-bullet line ends the list.
    if (!line) return;
    if (line.startsWith('- ')) {
      list = list || [];
      list.push(<li key={i}>{withLinks(line.slice(2), i)}</li>);
      return;
    }
    flush(i);
    // An imported post carries its in-body images as markdown: ![alt](src)
    const img = line.match(/^!\[([^\]]*)\]\((https?:[^)\s]+)\)$/);
    if (img) {
      blocks.push(
        <figure key={i} className="kba-fig">
          <img className="kba-img" src={img[2]} alt={img[1]} loading="lazy" />
        </figure>,
      );
      return;
    }
    if (line.startsWith('## ')) blocks.push(<h2 key={i} className="kba-h2">{line.slice(3)}</h2>);
    else if (line.startsWith('### ')) blocks.push(<h3 key={i} className="kba-h3">{line.slice(4)}</h3>);
    else if (line.startsWith('> ')) blocks.push(<p key={i} className="kba-lede">{withLinks(line.slice(2), i)}</p>);
    else blocks.push(<p key={i} className="kba-p">{withLinks(line, i)}</p>);
  });
  flush('end');
  return blocks;
}

/** HTML from the current editor wins, then structured blocks, then plain text. */
function renderBody(post) {
  const content = String(post.content || '');
  if (looksLikeHtml(content)) {
    return <div className="kba-html" dangerouslySetInnerHTML={{ __html: sanitizeHtml(content) }} />;
  }
  if (Array.isArray(post.structured_content) && post.structured_content.length) {
    return renderBlocks(post.structured_content);
  }
  return renderMarkdownish(content);
}

/** Tags are the list at the foot of a post; categories are the bar at the top. */
const tagsOf = (post) => {
  const raw = Array.isArray(post?.tags) ? post.tags : [];
  return [...new Set(raw.map((t) => String(t).trim()).filter(Boolean))].slice(0, 24);
};

export default function BlogArticle({ slug, post: givenPost, preview = false }) {
  // undefined = loading, null = not found
  const [post, setPost] = useState(givenPost || undefined);
  const [usingSample, setUsingSample] = useState(false);
  const [recent, setRecent] = useState([]);

  /* The three most recent posts, as the live site shows under every article.
     The post being read is dropped, so it never recommends itself. */
  useEffect(() => {
    let off = false;
    publicApi.blogs.posts({ limit: 4 })
      .then((rows) => { if (!off) setRecent((rows || []).filter((r) => r.slug !== slug).slice(0, 3)); })
      .catch(() => { /* the block simply does not show */ });
    return () => { off = true; };
  }, [slug]);

  useEffect(() => {
    if (givenPost) { setPost(givenPost); return undefined; }
    let off = false;
    (async () => {
      const found = await publicApi.blogs.post(slug);
      if (off) return;
      if (found) { setPost(found); setUsingSample(false); return; }
      const sample = BLOG_SAMPLE_POSTS.find((p) => p.slug === slug);
      setPost(sample || null);
      setUsingSample(Boolean(sample));
    })();
    return () => { off = true; };
  }, [slug, givenPost]);

  const tagList = tagsOf(post);

  return (
    <main className={`kba ${preview ? 'kba--preview' : ''}`}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {/* koott.in's post page carries no category bar: it opens straight on the
          author row, then the title. */}

      {post === undefined && <p className="kba-state">Loading…</p>}

      {post === null && (
        <div className="kba-state">
          <p>We couldn’t find that post.</p>
          <p><a className="kba-back" href="/blog">Back to all posts</a></p>
        </div>
      )}

      {post && (
        <article className="kba-article">
          <div className="kba-meta">
            <span className="kba-avatar" aria-hidden />
            <span className="kba-byline">
              {post.author_name || 'Koott'} · {formatPostDate(post.published_at || post.created_at)}
              {post.read_time_minutes ? ` · ${post.read_time_minutes} min read` : ''}
            </span>
          </div>

          <h1 className="kba-title">{post.title}</h1>

          {post.featured_image_url && (
            <img className="kba-cover" {...sizedImg(post.featured_image_url, [640, 960, 1280, 1600], '(max-width: 960px) 100vw, 900px')} alt="" fetchPriority="high" />
          )}

          <div className="kba-body">{renderBody(post)}</div>

          {usingSample && (
            <p className="kba-note">
              This is a sample post — it is replaced automatically once the CMS has a
              published article at this slug.
            </p>
          )}

          {tagList.length > 0 && (
            <ul className="kba-tags" aria-label="Tags">
              {tagList.map((t) => (
                <li key={t}><a href={`/blog?tag=${encodeURIComponent(t)}`}>{t}</a></li>
              ))}
            </ul>
          )}

          {recent.length > 0 && (
            <section className="kba-recent" aria-labelledby="kba-recent-h">
              <header>
                <h2 id="kba-recent-h">Recent Posts</h2>
                <a href="/blog">See All</a>
              </header>
              <ul>
                {recent.map((r) => (
                  <li key={r.slug}>
                    <a href={`/blog/${r.slug}`}>
                      {r.featured_image_url
                        ? <img {...sizedImg(r.featured_image_url, [400, 640, 800], '(max-width: 768px) 100vw, 360px')} alt="" loading="lazy" decoding="async" />
                        : <span className="kba-recent-ph" aria-hidden />}
                      <b>{r.title}</b>
                      <small>
                        {formatPostDate(r.published_at || r.created_at)}
                        {r.read_time_minutes ? ` · ${r.read_time_minutes} min read` : ''}
                      </small>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <p className="kba-backrow"><a className="kba-back" href="/blog">← All posts</a></p>
        </article>
      )}
    </main>
  );
}

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Mulish:wght@300;400;500;600;700&family=Jost:wght@300;400;500;600;700&display=swap');

.kba{
  --k-ink:#100E0E;
  --k-accent:#3D985C;
  --k-line:rgba(38,34,34,.16);
  --k-display:'Jost','Brandon Grotesque',ui-sans-serif,system-ui,sans-serif;
  --k-display-w:300;            /* Brandon Grotesque Light */
  --k-body:'Mulish','Avenir Light','Avenir Next','Avenir',ui-sans-serif,system-ui,sans-serif;
  --k-body-w:300;               /* Avenir LT 35 Light */
  padding-top:64px;              /* Header.jsx is fixed and h-16 */
  display:block;background:#fff;color:var(--k-ink);font-family:var(--k-body)!important;
}
.kba.kba--preview{padding-top:0;}
.kba *{box-sizing:border-box;}

/* koott.in's post column measures 740px; every block in it is separated by a
   uniform 27px, and the cover sits 34px under the title. */
.kba-article{max-width:780px;margin:0 auto;padding:44px 20px 90px;}

.kba-meta{display:flex;align-items:center;gap:12px;}
.kba-avatar{
  width:32px;height:32px;border-radius:50%;flex:none;
  background:linear-gradient(180deg,#F0FFEC 0%,#D4FFC2 100%);
}
.kba-byline{
  font-family:var(--k-body)!important;font-size:14px!important;font-weight:var(--k-body-w)!important;
  line-height:21px!important;letter-spacing:normal!important;color:var(--k-ink)!important;
}

/* Measured off koott.in: 40/50 on a laptop, 26/36.4 on a phone, weight 400,
   letter-spacing normal. The post column is 740px wide there too. */
.kba-title,.kba-title:not(#_){
  font-family:var(--k-display)!important;font-size:40px!important;font-weight:var(--k-display-w)!important;
  line-height:50px!important;letter-spacing:normal!important;color:var(--k-ink)!important;
  margin:21px 0 0;
}
.kba-cover{
  display:block;width:100%;aspect-ratio:16/9;height:auto;object-fit:cover;margin:34px 0 0;background:#EFF4F0;
}

.kba-body{margin:27px 0 0;}
.kba-p,.kba-html p{
  font-family:var(--k-body)!important;font-size:18px!important;font-weight:var(--k-body-w)!important;
  line-height:27px!important;letter-spacing:normal!important;color:var(--k-ink)!important;margin:27px 0 0;
}
.kba-lede{
  font-family:var(--k-body)!important;font-size:18px!important;font-weight:var(--k-body-w)!important;
  font-style:italic;line-height:1.5em!important;letter-spacing:0!important;
  color:var(--k-ink)!important;margin:27px 0 0;
}
.kba-h2,.kba-html h1,.kba-html h2,
.kba-h2:not(#_),.kba-html h1:not(#_),.kba-html h2:not(#_){
  font-family:var(--k-display)!important;font-size:28px!important;font-weight:var(--k-display-w)!important;
  line-height:35px!important;letter-spacing:normal!important;color:var(--k-ink)!important;margin:27px 0 0;
}
.kba-h3,.kba-html h3,.kba-html h4,.kba-html h5,.kba-html h6,
.kba-h3:not(#_),.kba-html h3:not(#_),.kba-html h4:not(#_),.kba-html h5:not(#_),.kba-html h6:not(#_){
  font-family:var(--k-display)!important;font-size:22px!important;font-weight:var(--k-display-w)!important;
  line-height:27px!important;letter-spacing:normal!important;color:var(--k-ink)!important;margin:27px 0 0;
}
.kba-ul,.kba-html ul{margin:27px 0 0;padding-left:27px;list-style:disc!important;}
.kba-ol,.kba-html ol{margin:27px 0 0;padding-left:27px;list-style:decimal!important;}
.kba-ul li,.kba-ol li,.kba-html li{
  display:list-item!important;list-style:inherit!important;
  font-family:var(--k-body)!important;font-size:18px!important;font-weight:var(--k-body-w)!important;
  /* 18/27 and no space between items, as on the live post */
  line-height:27px!important;letter-spacing:normal!important;color:var(--k-ink)!important;margin:0;
}
.kba-html li p{margin:0!important;}
.kba-quote,.kba-html blockquote{
  margin:27px 0 0;padding:4px 0 4px 20px;border-left:3px solid var(--k-accent);
}
.kba-quote p,.kba-html blockquote p,.kba-html blockquote{
  font-family:var(--k-body)!important;font-size:18px!important;font-style:italic;
  line-height:1.5em!important;letter-spacing:0!important;color:var(--k-ink)!important;margin:0;
}
.kba-quote cite{display:block;margin-top:8px;font-style:normal;font-size:15px;color:#5B5757;}
.kba-fig,.kba-html figure{margin:27px 0 0;}
.kba-img,.kba-html img{display:block;max-width:100%;height:auto;margin:27px auto 0;border-radius:0;}

/* Tags, as the live post has them: a wrapped row of small links. */
/* Square 14px chips with a hairline, 8px apart. koott.in draws no rule above
   them — the live post page has no divider anywhere on it. */
.kba-tags{display:flex;flex-wrap:wrap;gap:8px;margin:48px 0 0;padding:0;list-style:none;}
.kba-tags a{display:inline-block;padding:6px 12px;background:#fff;
  border:0.8px solid rgba(16,14,14,.2);border-radius:0;
  font-family:var(--k-body)!important;font-size:14px!important;font-weight:var(--k-body-w)!important;
  line-height:17px!important;letter-spacing:normal!important;color:var(--k-ink)!important;
  text-decoration:none;}
.kba-tags a:hover{border-color:var(--k-accent);color:var(--k-accent)!important;}

/* Recent Posts / See All. The strip is 940 wide on koott.in — wider than the
   740 the post itself runs in — so it breaks out of the column. */
.kba-recent{
  margin:72px 0 0;width:min(940px,calc(100vw - 40px));
  position:relative;left:50%;transform:translateX(-50%);
}
.kba-recent header{display:flex;align-items:baseline;justify-content:space-between;gap:16px;margin-bottom:21px;}
.kba-recent h2,.kba-recent h2:not(#_){
  font-family:var(--k-body)!important;font-size:18px!important;font-weight:var(--k-body-w)!important;
  line-height:27px!important;letter-spacing:normal!important;color:var(--k-ink)!important;margin:0;
}
.kba-recent header a{
  font-family:var(--k-body)!important;font-size:14px!important;font-weight:var(--k-body-w)!important;
  line-height:21px!important;letter-spacing:normal!important;color:var(--k-ink)!important;
  text-decoration:none;
}
.kba-recent header a:hover{color:var(--k-accent)!important;}
.kba-recent ul{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:36px;margin:0;padding:0;list-style:none;}
.kba-recent a{text-decoration:none;color:inherit;display:block;}
.kba-recent img,.kba-recent-ph{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:0;background:#EFF4F0;margin:0 0 24px;}
.kba-recent b{
  display:block;padding:0 24px;
  font-family:var(--k-display)!important;font-size:18px!important;font-weight:var(--k-display-w)!important;
  line-height:24px!important;letter-spacing:normal!important;
}
.kba-recent small{display:block;margin-top:6px;padding:0 24px;font-size:12px!important;color:#5B5757;}
@media (max-width:720px){
  .kba-recent ul{grid-template-columns:1fr;gap:18px;}
}
.kba-fig .kba-img{margin-top:0;}
/* An image resized in the editor carries its own width, as a percentage of the
   column. The editor's chrome (drag handle, resize grip) is not rendered here,
   and the block centres itself at whatever width it was given. */
.kba-html .doc-editor-img-block,.kba-html .document-editor-image-wrapper{
  display:block;margin:27px auto 0;max-width:100%;
}
.kba-html .doc-editor-img-block img,.kba-html .document-editor-image-wrapper img{
  width:100%;margin:0;
}
.kba-html .doc-editor-img-overlay,
.kba-html .doc-editor-img-drag-handle,
.kba-html .doc-editor-img-resize{display:none!important;}
.kba-cap,.kba-html figcaption{
  margin-top:8px;text-align:center;font-family:var(--k-body)!important;font-size:14px!important;color:#5B5757!important;
}
.kba-html pre{
  margin:27px 0 0;padding:14px 16px;background:#F5F7F6;border-radius:6px;overflow-x:auto;
  font-family:ui-monospace,Menlo,Consolas,monospace;font-size:14px;line-height:1.5;
}
.kba-html code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.9em;}
.kba-html hr{border:0;border-top:1px solid var(--k-line);margin:27px 0 0;}
.kba-html table{border-collapse:collapse;margin:27px 0 0;width:100%;display:block;overflow-x:auto;}
.kba-html th,.kba-html td{border:1px solid var(--k-line);padding:8px 10px;font-size:16px;text-align:left;}
.kba-html > :first-child{margin-top:0;}
.kba-spacer{height:28px;}
.kba-body a{color:var(--k-accent)!important;text-decoration:underline;}

/* Same reason as the listing: hold the fold while the post loads so the footer
   does not ride up into the middle of the screen and then drop. */
.kba:has(.kba-state){min-height:86vh;}
.kba-state{
  font-family:var(--k-body)!important;font-size:16px!important;letter-spacing:0!important;
  color:#5B5757!important;text-align:center;margin:80px 0;
}
.kba-note{
  font-family:var(--k-body)!important;font-size:14px!important;letter-spacing:0!important;
  color:#5B5757!important;margin:40px 0 0;padding-top:16px;border-top:1px solid var(--k-line);
}
.kba-backrow{margin:28px 0 0;}
.kba-back{
  font-family:var(--k-body)!important;font-size:15px!important;letter-spacing:0!important;
  color:var(--k-accent)!important;text-decoration:none;
}
.kba-back:hover{text-decoration:underline;}

@media (max-width:640px){
  /* koott.in serves the blog on a fixed 320px canvas (<meta name="viewport"
     content="width=320">) and scales it to the device, so its lengths render at
     viewport/320 — 1.17x on a 375px phone. --k-u is that unit, so the figures
     here are koott.in's own and land at its rendered size. Capped at 1.35px
     (432px viewport), past which koott.in serves its desktop layout.

     The heading rules above carry :not(#_) to outrank globals.css, so the phone
     sizes have to carry it too or the desktop figures win here. */
  .kba{--k-u:min(calc(100vw / 320),1.35px);}

  .kba-article{
    padding:calc(44 * var(--k-u)) calc(18 * var(--k-u)) calc(90 * var(--k-u));
  }
  .kba-meta{gap:calc(12 * var(--k-u));}
  .kba-title,.kba-title:not(#_){
    font-size:calc(26 * var(--k-u))!important;line-height:calc(36.4 * var(--k-u))!important;
  }
  .kba-cover{aspect-ratio:16/9;height:auto;}
  .kba-body{margin-top:calc(27 * var(--k-u));}
  .kba-p,.kba-lede,.kba-ul li,.kba-ol li,.kba-html p,.kba-html li,.kba-quote p,.kba-html blockquote{
    font-size:calc(16 * var(--k-u))!important;line-height:calc(24 * var(--k-u))!important;
  }
  .kba-p,.kba-html p,.kba-lede,.kba-quote,.kba-html blockquote,
  .kba-fig,.kba-html figure,.kba-ul,.kba-html ul,.kba-ol,.kba-html ol{
    margin-top:calc(27 * var(--k-u));
  }
  .kba-ul,.kba-html ul,.kba-ol,.kba-html ol{padding-left:calc(27 * var(--k-u));}
  .kba-quote,.kba-html blockquote{padding-left:calc(20 * var(--k-u));}
  .kba-h2,.kba-html h1,.kba-html h2,
  .kba-h2:not(#_),.kba-html h1:not(#_),.kba-html h2:not(#_){
    font-size:calc(24 * var(--k-u))!important;line-height:calc(35 * var(--k-u))!important;
    margin-top:calc(27 * var(--k-u));
  }
  .kba-h3,.kba-html h3,.kba-html h4,.kba-html h5,.kba-html h6,
  .kba-h3:not(#_),.kba-html h3:not(#_),.kba-html h4:not(#_),.kba-html h5:not(#_),.kba-html h6:not(#_){
    font-size:calc(20 * var(--k-u))!important;line-height:calc(27 * var(--k-u))!important;
    margin-top:calc(27 * var(--k-u));
  }
  .kba-cap,.kba-html figcaption{font-size:calc(14 * var(--k-u))!important;margin-top:calc(8 * var(--k-u));}
  .kba-tags{gap:calc(8 * var(--k-u));margin-top:calc(48 * var(--k-u));}
}
`;
