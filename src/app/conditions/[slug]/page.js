/**
 * /conditions/<slug> — what a "Can help you with" chip on a therapist profile opens.
 * Static: one page per concern in data/concernDetails.js, built at build time. The copy
 * says what the concern is, its common signs and how therapy helps, and ends on
 * "Find a therapist for …". Styled in the Koott 2.0 look of the profile (Figtree, the
 * same greens and greys, 16 px gutters on a phone).
 */

import { notFound } from 'next/navigation';
import { CONCERN_SLUGS, findConcern } from '@/data/concernDetails';
import ConditionCta from './ConditionCta';

export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return CONCERN_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const c = findConcern(slug);
  if (!c) return {};
  return {
    title: `${c.title}: signs and how therapy helps`, // the root layout adds "| Koott"
    description: c.what,
    alternates: { canonical: `/conditions/${slug}` },
  };
}

const CSS = `
.cnd{
  --ink:#1C241F; --ink-2:#3D4842; --ink-soft:#535E58; --ink-mute:#6B746F; --line:#E3E7E5;
  --tile:#F5F7F6; --page:#F9FAFA; --green:#2E7D5A; --bright:#39AC71; --dark:#083226;
  background:var(--page);color:var(--ink);min-height:100vh;padding:var(--spacing-k-header-height) 0 0;
  font-family:'Figtree',ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased;
}
.cnd *{box-sizing:border-box;}
.cnd :is(p,h1,h2,h3,ul,li):not(#_){font-family:inherit!important;margin:0!important;letter-spacing:normal!important;}
.cnd-wrap{max-width:640px;margin:0 auto;padding:24px 16px 64px;display:flex;flex-direction:column;gap:32px;}
.cnd-crumb{font-size:12px;font-weight:600;line-height:16px;letter-spacing:.55px!important;text-transform:uppercase;color:var(--green);}
.cnd-hero{display:flex;flex-direction:column;gap:12px;}
.cnd h1:not(#_){font-size:28px!important;font-weight:600!important;line-height:36px!important;letter-spacing:-.28px!important;color:var(--ink)!important;}
.cnd-lede:not(#_){font-size:16px!important;line-height:24px!important;color:var(--ink-2)!important;}
.cnd-card{background:#fff;border:1px solid var(--line);border-radius:16px;corner-shape:var(--k-corner);padding:20px 16px;display:flex;flex-direction:column;gap:14px;}
.cnd h2:not(#_){font-size:18px!important;font-weight:600!important;line-height:24px!important;letter-spacing:-.09px!important;color:var(--ink)!important;}
.cnd ul{list-style:none;padding:0;display:flex;flex-direction:column;gap:10px;}
.cnd li{display:flex;gap:10px;align-items:flex-start;font-size:15px;line-height:22px;color:var(--ink-2);}
.cnd li svg{flex:none;width:18px;height:18px;margin-top:2px;}
.cnd-note:not(#_){font-size:13px!important;line-height:18px!important;color:var(--ink-mute)!important;}
.cnd-cta{
  display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:12px 24px;align-self:stretch;
  border-radius:9999px;background:linear-gradient(180deg,#5DC189 0%,#39AC71 100%);color:#fff;text-decoration:none;
  font-size:16px;font-weight:600;line-height:20px;text-align:center;
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.4),0 1px 3px rgba(15,72,54,.08),0 11px 7px rgba(15,72,54,.04);
  transition:transform var(--km-dur-press,160ms) var(--km-ease-out,ease);
}
.cnd-cta:active{transform:scale(.97);}
/* Story 1.1: the list text and the button keep the old global .01em tracking
   they were captured with (that layer is gone, story 14.1). */
.cnd span,.cnd a{letter-spacing:.01em;}
@media (min-width:640px){.cnd-cta{align-self:flex-start;}.cnd h1:not(#_){font-size:36px!important;line-height:44px!important;}}
`;

const Dot = (
  <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" fill="#EFFCF2" /><path d="m5.6 9.2 2.2 2.2 4.4-4.6" fill="none" stroke="#39AC71" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

export default async function ConditionPage({ params }) {
  const { slug } = await params;
  const c = findConcern(slug);
  if (!c) notFound();
  return (
    <main className="cnd">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="cnd-wrap">
        <header className="cnd-hero">
          <span className="cnd-crumb">Understanding</span>
          <h1>{c.title}</h1>
          <p className="cnd-lede">{c.what}</p>
        </header>

        <section className="cnd-card" aria-labelledby="cnd-signs">
          <h2 id="cnd-signs">Common signs</h2>
          <ul>{c.signs.map((s) => <li key={s}>{Dot}<span>{s}</span></li>)}</ul>
          <p className="cnd-note">Everyone experiences this differently. Having some of these does not mean you have a condition; a therapist can help you make sense of it.</p>
        </section>

        <section className="cnd-card" aria-labelledby="cnd-helps">
          <h2 id="cnd-helps">How therapy helps</h2>
          <ul>{c.helps.map((s) => <li key={s}>{Dot}<span>{s}</span></li>)}</ul>
        </section>

        <ConditionCta title={c.title} />
        <p className="cnd-note">If you are in crisis or thinking about harming yourself, call 112 or go to your nearest emergency department.</p>
      </div>
    </main>
  );
}
