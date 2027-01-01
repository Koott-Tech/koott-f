/**
 * Latest articles (D2.4; Figma 10699:13950 in the confirmed frame 10699:12890;
 * the SEO doc's item k). The newest posts from the blog's own list (GET /blogs,
 * read on the server by lib/homeSections), in a sideways rail of 248-wide cards.
 * Each card links to the post through lib/blog/postHref, the one place a post's
 * address is made (D6.1 moves it to /post/<slug> there). "See all" goes to the
 * blog. With no posts (koott-b down) the section is not drawn. D11.6: each
 * cover is a soft illustration for the post's topic, not the blog's stock
 * photo: lib/blog/coverFor, the blog's one topic-to-cover mapping (D11.11).
 * D11.17: on Home only, that topic picks a calm Unsplash photo instead
 * (./homeCoverFor), falling back to the illustration.
 *
 * Props: `articles` ([{ slug, title, image }]; `image` is not drawn here).
 */

import Image from 'next/image';
import Link from 'next/link';
import { postHref } from '@/lib/blog/postHref';
import { SITE_PAGES } from '@/components/site/sitePages';
import { ARTICLES } from './homeContent';
import { homeCoverFor } from './homeCoverFor';
import s from './LatestArticles.module.css';

/** The title, its part after the colon in grey (31 Dec, Figma 10872:6573). */
function PostTitle({ title }) {
  const at = title.indexOf(': ');
  if (at < 0) return <span className={s.postTitle}>{title}</span>;
  return <span className={s.postTitle}>{title.slice(0, at + 2)}<span className={s.postRest}>{title.slice(at + 2)}</span></span>;
}

export default function LatestArticles({ articles = [] }) {
  const posts = (Array.isArray(articles) ? articles : []).filter((p) => p?.slug && p?.title);
  if (posts.length === 0) return null;
  return (
    <section className={s.section} aria-labelledby="home-articles">
      <div className={s.head}>
        <h2 className={s.title} id="home-articles">{ARTICLES.title}</h2>
        <Link className={s.seeAll} href={SITE_PAGES.articles.href}>
          {ARTICLES.seeAll}<span className={s.visuallyHidden}> articles</span>
        </Link>
      </div>
      <ul className={s.rail}>
        {posts.map((p) => (
          <li className={s.item} key={p.slug}>
            <Link className={s.card} href={postHref(p.slug)}>
              <span className={s.cover}>
                <Image
                  className={s.coverImg}
                  src={homeCoverFor(p)}
                  alt=""
                  width={960}
                  height={620}
                  sizes="(min-width: 1100px) 384px, 248px"
                  style={{ width: '100%', height: '100%' }}
                />
              </span>
              <PostTitle title={p.title} />
              <span className={s.read} aria-hidden="true">
                {ARTICLES.read}
                <Image src="/design/home5/article-arrow.svg" alt="" width={16} height={16} style={{ width: 16, height: 16 }} unoptimized />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
