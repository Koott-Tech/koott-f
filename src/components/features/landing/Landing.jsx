'use client';

/**
 * Condition landing page — Koott 2.0 (features/landing since story 3.10; was
 * components/landing2/Landing2, with its injected LANDING2_CSS).
 *
 * Built to the Figma file "Koott 2.0" (EzLwBjoYNqTa9RMEmOfyQO), section
 * "Landing Page (WIP)", screen "Anxiety landing · v2" (7963:27756), drawn at
 * 402 px. It replaced ConditionPageTemplate, which was built to the older PDFs
 * (the condition pages moved to ServicePage in story 7.1 and that file is gone).
 *
 *   hero          a video card, who reviewed the page, the headline, two calls
 *                 to action and four numbers
 *   therapists    the home page's own therapist cards, live from the API
 *   reviews       what clients said, from the page's own copy
 *   how it works  the four steps
 *   why Koott     the reasons, over the brand banner
 *   pricing       the plan this condition starts at, and what else is available
 *   understanding what it feels like, and two things to open and read
 *   blog          the latest posts, live from the CMS
 *   FAQ           the page's own questions
 *   final CTA     the same closing card the home page uses
 *
 * The copy is the page's own (data/conditions/…), so every one of the 45
 * condition pages gets this design from its existing content; only the two live
 * lists — therapists and blog posts — come from the API.
 *
 * Styles: Landing.module.css. The therapist cards are the shared TherapistCard
 * and the plan the shared PlanCard (components/composites, stories 3.1, 3.10).
 */

import { postHref } from '@/lib/blog/postHref';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { concernHref } from '@/lib/filters/listingUrl';
import AuthModal from '@/components/features/login/AuthModal';
import { SiteMenu } from '@/components/site/SiteMenu';
import { useFrameSession } from '@/components/site/useFrameSession';

import { publicApi } from '@/lib/api/public';
import { fetchTherapistOrder, applyTherapistOrder } from '@/lib/therapistOrder';
import { isBookable } from '@/lib/notBookable';
import { profileSlug, therapistSlug } from '@/lib/therapistSlug';
import { TherapistCard } from '@/components/composites/TherapistCard';
import { PlanCard } from '@/components/composites/PlanCard';
import { SUPPORT_WHATSAPP } from '@/lib/contact';
import { inr as money } from '@/lib/format';
import css from './Landing.module.css';
import { Logo } from '@/components/primitives/Logo';
import { therapistPhoto } from '@/lib/therapistPhoto';

const CARE_WHATSAPP = SUPPORT_WHATSAPP; // lib/contact
const ART = '/design/home2';

/* Icon colours: tokens, or the --k-ref-* names in styles/reference-overrides.css. */
const PAINT = {
  ink: 'var(--k-ref-landing-ink)',
  brand: 'var(--k-green-600)',
  whatsapp: 'var(--k-ref-whatsapp)',
  ink700: 'var(--k-neutral-700)',
  muted: 'var(--k-neutral-500)',
  stars: 'var(--color-k-accent-rating)', // EX-4 "Stars on landing": Fix (accent-rating), story 3.10
};

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' };
const I = {
  burger: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" style={{ stroke: PAINT.ink }} strokeWidth="2" strokeLinecap="round" fill="none" /></svg>,
  play: <svg viewBox="0 0 22 22" aria-hidden="true"><path d="M7.5 4.6v12.8c0 .6.6 1 1.1.7l10-6.4c.5-.3.5-1 0-1.3l-10-6.5c-.5-.3-1.1.1-1.1.7Z" style={{ fill: PAINT.brand }} /></svg>,
  whatsapp: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.7 15L2 22l5.2-1.3A10 10 0 1 0 12 2Zm5.6 14.1c-.2.7-1.3 1.3-1.9 1.3-.5 0-1.1.2-3.6-.8-3-1.3-5-4.4-5.1-4.6-.2-.2-1.2-1.6-1.2-3.1s.8-2.2 1.1-2.5c.3-.3.6-.4.8-.4h.6c.2 0 .4 0 .7.5l.9 2.2c.1.2.1.4 0 .6l-.4.6-.3.3c-.1.1-.3.3-.1.6.2.3.8 1.4 1.8 2.3 1.3 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l.9-1c.2-.2.4-.2.6-.1l2.1 1c.3.1.5.2.5.3.1.2.1.6-.1 1Z" style={{ fill: PAINT.whatsapp }} /></svg>,
  chev: <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M6.75 4.5 11.25 9l-4.5 4.5" {...S} style={{ stroke: PAINT.ink700 }} /></svg>,
  chevMute: <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M6.75 4.5 11.25 9l-4.5 4.5" {...S} style={{ stroke: PAINT.muted }} /></svg>,
  chevGreen: <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" {...S} style={{ stroke: PAINT.brand }} strokeWidth={1.33} /></svg>,
  arrow: <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.3 8h9.4M9.3 4.7 12.7 8l-3.4 3.3" {...S} style={{ stroke: PAINT.brand }} strokeWidth={1.33} /></svg>,
  plus: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4.2v11.6M4.2 10h11.6" {...S} style={{ stroke: PAINT.muted }} strokeWidth={1.67} /></svg>,
  minus: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.2 10h11.6" {...S} style={{ stroke: PAINT.muted }} strokeWidth={1.67} /></svg>,
  star: <svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 1l1.8 3.7 4.1.6-3 2.9.7 4.1L7 10.4 3.4 12.3l.7-4.1-3-2.9 4.1-.6L7 1Z" style={{ fill: PAINT.stars }} /></svg>,
  translate: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 4.6h7.1M6 3v1.6m2 0c0 3.1-2.4 5.7-5.5 5.7m5.5-5.7c0 1.7-.9 3.3-2.3 4.4M7.3 9.1 5 6.9m5.4 8.2h6.1m-7.3 2.3 4.2-9.1 4.1 9.1" {...S} style={{ stroke: PAINT.brand }} strokeWidth={1.67} /></svg>,
  shield: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.2 3.8 4.6v4.8c0 3.4 2.4 6.1 6.2 8.4 3.8-2.3 6.2-5 6.2-8.4V4.6L10 2.2Zm-2.3 7.3 1.8 1.8 3.3-3.4" {...S} style={{ stroke: PAINT.brand }} strokeWidth={1.67} /></svg>,
  target: <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5" {...S} style={{ stroke: PAINT.brand }} strokeWidth={1.67} /><circle cx="10" cy="10" r="3.75" {...S} style={{ stroke: PAINT.brand }} strokeWidth={1.67} /><circle cx="10" cy="10" r="1" style={{ fill: PAINT.brand }} /></svg>,
  lock: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.3 8.6V6.4a3.7 3.7 0 1 1 7.4 0v2.2M5 8.6h10v8.1H5V8.6Z" {...S} style={{ stroke: PAINT.brand }} strokeWidth={1.67} /></svg>,
};

const REASON_ICONS = [I.translate, I.shield, I.target, I.lock];
const initials = (n) => (n || '').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || '·';

export default function Landing({ page }) {
  /* The condition route hands this component the whole page row; older callers
     passed just its content, so both shapes are accepted. */
  const c = page?.content || page || {};
  const heroTitle = page?.hero_title || c.hero?.title || '';
  const [rows, setRows] = useState([]);
  const [order, setOrder] = useState(null);
  const [posts, setPosts] = useState([]);
  const [openLearn, setOpenLearn] = useState(0);
  const [openFaq, setOpenFaq] = useState(-1);
  // The site frame's menu and login (story 2.1, requirement 13): the burger opens
  // SiteMenu and Log In opens the login popup in place, so the visitor stays here.
  const router = useRouter();
  const session = useFrameSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const logIn = () => {
    if (session.kind === 'client') router.push('/profile');
    else if (session.kind === 'staff') router.push(session.dashboard);
    else setLoginOpen(true);
  };

  useEffect(() => {
    let live = true;
    (async () => {
      const [list, ord, blog] = await Promise.all([
        publicApi.therapists.all().catch(() => null),
        fetchTherapistOrder('default').catch(() => null),
        publicApi.blogs.posts({ limit: 6 }).catch(() => []),
      ]);
      if (!live) return;
      const people = list?.data?.psychologists || list?.data || [];
      setRows(Array.isArray(people) ? people : []);
      setOrder(ord || null);
      setPosts(Array.isArray(blog) ? blog.slice(0, 4) : []);
    })();
    return () => { live = false; };
  }, []);

  const cards = useMemo(() => {
    const mapped = rows.map((p) => ({
      id: p.id,
      slug: therapistSlug(p),
      pageSlug: profileSlug(p), // its /service-page URL (the live slug where it has one)
      name: p.name || `${p.first_name || ''} ${p.last_name || ''}`.trim(),
      role: p.designation || p.specialist_category || '',
      photo: therapistPhoto(p) || null,
      voice: p.voice_intro_url || null,
      tags: Array.isArray(p.area_of_expertise) ? p.area_of_expertise : [],
      years: p.experience_years ?? p.experience ?? null,
      languages: Array.isArray(p.languages) ? p.languages : [],
      bookable: isBookable(p),
      price: p.session_price ?? p.price ?? null,
    }));
    return order ? applyTherapistOrder(mapped, order) : mapped;
  }, [rows, order]);

  const twoCards = cards.slice(0, 2);
  const faces = cards.slice(0, 4);

  const hero = c.hero || {};
  const stats = Array.isArray(c.stats) ? c.stats.slice(0, 4) : [];
  const reviews = c.reviews?.items || [];
  const steps = c.howItWorks?.steps || [];
  const reasons = (c.why?.items || []).slice(0, 4);
  const plans = c.plans?.items || [];
  const signs = (c.seekHelp?.items || c.symptoms?.items || []).map((x) => x.title).filter(Boolean);
  const types = (c.types?.items || []).map((x) => x.title).filter(Boolean);
  const helps = (c.therapyHelps?.items || []).map((x) => x.title).filter(Boolean);
  const faqs = Array.isArray(c.faqs) ? c.faqs.slice(0, 6) : [];
  const from = plans.length ? Math.min(...plans.map((p) => Number(p.from) || Infinity)) : 749;

  const learn = [
    { title: `Types we treat`, tags: types },
    { title: 'How therapy helps', tags: helps },
  ].filter((x) => x.tags.length);

  // The listing with this page's concern applied (story 4.1, requirement 10).
  const bookHref = concernHref(page?.slug);

  return (
    <>
    <div className={css.root}>
      {/* ───────── header ───────── */}
      <div className={css.wrap}>
        <header className={css.head}>
          <Link href="/" className={css.logo} aria-label="Koott home">
            <Logo size="hero" label="" />
          </Link>
          <div className={css.headRight}>
            <button type="button" className={css.login} onClick={logIn}>Log In</button>
            <button type="button" className={css.burger} data-lp-burger="" aria-label="Menu" onClick={() => setMenuOpen(true)}>{I.burger}</button>
          </div>
        </header>

        {/* ───────── hero ───────── */}
        <section className={css.hero}>
          <div className={css.video}>
            <div className={css.videoInner}>
              {hero.image && <img src={hero.image} alt="" />}
              <span className={css.play} aria-hidden="true">{I.play}</span>
              <span className={css.cap}>
                <span className={css.capK}>Watch</span>
                <span className={css.capV}>What a first session feels like</span>
              </span>
            </div>
          </div>

          <div className={css.intro}>
            <div className={css.by}>
              <span className={css.faces}>
                {faces.slice(0, 3).map((t) => (t.photo
                  ? <img key={t.id} src={t.photo} alt="" />
                  : <span key={t.id}>{initials(t.name)}</span>))}
              </span>
              <span className={css.byText}>{hero.verifiedBy || 'Verified by licensed Malayali therapists'}</span>
            </div>
            <div className={css.headline}>
              <h1 className={css.h1}>{hero.title || heroTitle}</h1>
              <p className={css.sub}>{hero.subtitle}</p>
            </div>
          </div>

          <div className={css.ctas}>
            <Link className={css.btn} href={hero.primaryCta?.href || bookHref}>{hero.primaryCta?.label || 'Book a session'}</Link>
            <a
              className={`${css.btn} ${css.isPlain}`}
              href={`https://wa.me/${CARE_WHATSAPP}?text=${encodeURIComponent(`Hi Koott, I would like to know about ${heroTitle || 'therapy'}.`)}`}
              target="_blank"
              rel="noreferrer"
            >
              {I.whatsapp}WhatsApp us
            </a>
          </div>

          {stats.length > 0 && (
            <div className={css.stats}>
              {[0, 2].map((i) => (
                <div className={css.statRow} key={i}>
                  {stats.slice(i, i + 2).map((s) => (
                    <div className={css.stat} key={s.value + s.label}>
                      <span className={css.statV}>{s.value}</span>
                      <span className={css.statK}>{s.label}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ───────── therapists ───────── */}
        <section className={`${css.sec} ${css.isTight}`} id="therapists">
          <div className={css.headBlock}>
            <p className={css.eyebrow}>Therapists</p>
            <h2 className={css.h2}>{c.therapists?.title || 'Meet Malayali therapists'}</h2>
          </div>
          <div className={css.cards}>
            {twoCards.map((t) => (
              <TherapistCard
                key={t.id}
                therapist={t}
                nextAt={order?.nextAt?.get(String(t.id)) || null}
                slotsOnDay={order?.slotsOnDay?.get(String(t.id)) ?? null}
                profileHref={t.slug ? `/service-page/${t.pageSlug || t.slug}` : bookHref}
                bookHref={t.slug ? `/book/${t.slug}` : bookHref}
              />
            ))}
            <Link className={css.more} href={bookHref}>
              <span className={css.faces}>
                {faces.map((t) => (t.photo ? <img key={t.id} src={t.photo} alt="" /> : <span key={t.id}>{initials(t.name)}</span>))}
              </span>
              <span className={css.moreText}>See all therapists</span>
              {I.chev}
            </Link>
          </div>
        </section>

        {/* ───────── reviews ───────── */}
        {reviews.length > 0 && (
          <div className={css.reviewsWrap}>
            <section className={css.reviews}>
              <h2 className={css.h2}>{c.reviews?.title || 'Loved by Malayalees worldwide'}</h2>
              <div className={css.rail}>
                {reviews.slice(0, 6).map((r, i) => (
                  <article className={css.review} key={r.name + i}>
                    <div className={css.reviewTop}>
                      <span className={css.stars} aria-label="Five out of five">
                        {[0, 1, 2, 3, 4].map((n) => <span key={n} style={{ display: 'flex', width: 14, height: 14 }}>{I.star}</span>)}
                      </span>
                      <span className={css.reviewTime}>{r.age || ''}</span>
                    </div>
                    <p className={css.quote}>{r.quote}</p>
                    <div className={css.author}>
                      <span className={css.initial}>{initials(r.name)}</span>
                      <span className={css.authorN}>{(r.name || '').split(' ')[0]}.</span>
                      <span className={css.authorM}>{c.hero?.eyebrow ? 'Koott' : 'Koott'}</span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ───────── how it works ───────── */}
        {steps.length > 0 && (
          <section className={`${css.sec} ${css.isTight}`}>
            <div className={css.headBlock}>
              <p className={css.eyebrow}>How it works</p>
              <h2 className={css.h2}>{c.howItWorks?.title || 'Start in about five minutes'}</h2>
            </div>
            <div className={css.steps}>
              {steps.slice(0, 4).map((s, i) => (
                <article className={css.step} key={s.title}>
                  <span className={css.stepNo}>Step {i + 1}</span>
                  <h3 className={css.stepT}>{s.title}</h3>
                  <p className={css.stepB}>{s.body}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* ───────── why Koott ───────── */}
        {reasons.length > 0 && (
          <section className={css.sec}>
            <div className={`${css.headBlock} ${css.isSmall}`}>
              <p className={css.eyebrow}>Why Koott</p>
              <h2 className={css.h2}>{c.why?.title || 'Care that speaks your language'}</h2>
            </div>
            <div className={css.why}>
              <div className={css.whyBanner}>
                <img src={`${ART}/hero-landscape.webp`} alt="" />
                <span className={css.whyStrip}>Only you and your therapist. Always.</span>
              </div>
              <div className={css.reasons}>
                {reasons.map((r, i) => (
                  <div className={css.reason} key={r.title}>
                    <span className={css.badge} aria-hidden="true">{REASON_ICONS[i % REASON_ICONS.length]}</span>
                    <span className={css.reasonText}>
                      <span className={css.reasonT}>{r.title}</span>
                      <span className={css.reasonB}>{r.body}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ───────── pricing ───────── */}
        <section className={css.sec}>
          <div className={`${css.headBlock} ${css.isSmall}`}>
            <p className={css.eyebrow}>Pricing</p>
            <h2 className={css.h2}>{c.plans?.title || 'Simple, honest pricing'}</h2>
          </div>
          <div className={css.split}>
            <PlanCard
              price={Number.isFinite(from) ? from : 749}
              includes={['Licensed Malayali therapist', 'Video, audio or chat', 'Private and confidential']}
              cta={{ label: 'Book a session', href: bookHref }}
            />

            {plans.length > 1 && (
              <div className={css.also}>
                <p className={css.alsoK}>Also available</p>
                <div>
                  {plans.slice(1).map((p) => (
                    <Link className={css.alsoRow} href={bookHref} key={p.name}>
                      <span>{p.name}</span>{I.chevMute}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ───────── understanding ───────── */}
        {signs.length > 0 && (
          <section className={css.sec}>
            <div className={`${css.headBlock} ${css.isSmall}`}>
              <p className={css.eyebrow}>{c.seekHelp?.title ? 'Understanding' : 'Understanding'}</p>
              <h2 className={css.h2}>{c.seekHelp?.title || 'Does this sound like you?'}</h2>
              {c.seekHelp?.subtitle && <p className={css.lead}>{c.seekHelp.subtitle}</p>}
            </div>
            <div className={css.chips}>
              {signs.map((s) => <span className={css.chip} key={s}>{s}</span>)}
            </div>
            {learn.length > 0 && (
              <div className={css.learn}>
                {learn.map((x, i) => (
                  <div className={css.learnItem} key={x.title}>
                    <button type="button" className={css.learnRow} aria-expanded={openLearn === i}
                      onClick={() => setOpenLearn(openLearn === i ? -1 : i)}>
                      <span>{x.title}</span>{openLearn === i ? I.minus : I.plus}
                    </button>
                    {openLearn === i && (
                      <div className={css.learnBody}>
                        {x.tags.map((t) => <span className={css.tag} key={t}>{t}</span>)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ───────── blog ───────── */}
        {posts.length > 0 && (
          <section className={`${css.sec} ${css.isTight}`}>
            <div className={css.titleRow}>
              <h2 className={css.h2}>From our blog</h2>
              <Link className={css.seeall} href="/blog">See all {I.chevGreen}</Link>
            </div>
            <div className={css.rail}>
              {posts.map((p) => (
                <Link className={css.article} href={postHref(p.slug || String(p.id ?? ''))} key={p.id || p.slug}>
                  <img src={p.cover_image_url || p.image_url || `${ART}/hero-landscape.webp`} alt="" loading="lazy" />
                  <span className={css.articleT}>{p.title}</span>
                  <span className={css.read}>Read article {I.arrow}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ───────── FAQ ───────── */}
        {faqs.length > 0 && (
          <section className={`${css.sec} ${css.isTight}`}>
            <div className={css.headBlock}>
              <p className={css.eyebrow}>FAQ</p>
              <h2 className={css.h2}>Questions, answered</h2>
            </div>
            <div>
              {/* Motion as Home's FAQ (D7b, D8): the answer opens and closes on
                  .km-collapse (closed answers are inert and hidden from assistive
                  tech) and the + / − crosses over on .km-swap. */}
              {faqs.map((f, i) => {
                const isOpen = openFaq === i;
                const answerId = `lp-faq-${i}`;
                return (
                  <div className={css.faqItem} key={f.q}>
                    <button type="button" className={css.faqRow} aria-expanded={isOpen} aria-controls={answerId}
                      onClick={() => setOpenFaq(isOpen ? -1 : i)}>
                      <span>{f.q}</span>
                      <span className={`km-swap ${css.faqSign}`} key={isOpen ? 'open' : 'shut'} aria-hidden="true">{isOpen ? I.minus : I.plus}</span>
                    </button>
                    <div className="km-collapse" data-open={isOpen} id={answerId} aria-hidden={!isOpen} inert={!isOpen}>
                      <div><p className={css.faqA}>{f.a}</p></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* ───────── final CTA ───────── */}
      <section className={css.final}>
        <div className={css.wrap}>
          <div className={css.finalCard}>
            <div className={css.finalText}>
              <h2 className={css.finalT}>Take the first step today</h2>
              <p className={css.finalB}>{c.finalCta?.text || 'Talk to a licensed Malayali therapist and start feeling calmer.'}</p>
            </div>
            <div className={css.finalBtns}>
              <Link className={css.finalBtn} href={c.finalCta?.cta?.href || bookHref}>
                {c.finalCta?.cta?.label || 'Book a session'}
              </Link>
              <p className={css.finalNote}>From {money(Number.isFinite(from) ? from : 749)} per session · Next slot today</p>
            </div>
          </div>
        </div>
      </section>
    </div>
    {/* Outside the page root, so its resets don't reach the frame's parts. */}
    <SiteMenu isOpen={menuOpen} onOpenChange={setMenuOpen} onLogIn={() => setLoginOpen(true)} />
    {loginOpen ? <AuthModal open={loginOpen} onClose={() => setLoginOpen(false)} /> : null}
    </>
  );
}
