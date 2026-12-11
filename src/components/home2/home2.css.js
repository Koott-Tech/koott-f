/**
 * Home (Koott 2.0) — every size, space, weight and colour here is read from the Figma
 * file "Koott 2.0", section Home (WIP), screen 7858:79928, which is drawn at 402 px.
 * The phone rules come first and match that screen to the pixel; the rules at the end
 * widen the same page for tablets and laptops.
 *
 * !important appears where globals.css sets a site-wide heading or paragraph style that
 * would otherwise win over these.
 */

export const HOME2_CSS = `
.h2{
  --ink:var(--color-k-text-primary); --ink-soft:var(--color-k-text-secondary); --ink-mute:#767676; --green:var(--color-k-text-brand); --green-bright:#4CBC7A;
  --line:var(--color-k-border-default); --line-soft:#F5F5F5; --tile:var(--color-k-surface-page); --dark:var(--color-k-surface-brand-dark);
  /* Local overrides (EX-1, the look is frozen): --ink-mute #767676 and --green-bright #4CBC7A
     differ from the tokens (text-tertiary, border-brand); fixing them is an EX-4 story with
     its own screenshots. --line-soft has no token. Everything else reads styles/tokens.css. */
  background:#fff; color:var(--ink);
  font-family:'Figtree',ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;
  -webkit-font-smoothing:antialiased;
}
.h2 *,.h2 *::before,.h2 *::after{box-sizing:border-box;}
/* :where() keeps this reset at zero weight, so each component's own rules win over it. */
.h2 :where(button){font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;}
.h2 :where(a){text-decoration:none;color:inherit;}
.h2 :where(img){display:block;}
/* globals.css forces Poppins on every heading ("h2:not(#_)") and Inter on every
   paragraph ("p"), both !important; this is the selector that outranks them, so the
   page keeps Figtree (the Koott 2.0 type). */
.h2 :is(p,h1,h2,h3,h4,h5,h6):not(#_){font-family:inherit!important;}

/* ───────── hero ───────── */
.h2-hero{
  position:relative;display:flex;flex-direction:column;gap:1px;overflow:hidden;overflow:clip;
  background:linear-gradient(180deg,#083226 0%,#189874 100%);
}
.h2-hero-glow{
  position:absolute;left:-62px;bottom:0;width:512px;height:313px;border-radius:50%;
  background:#FBFFDA;filter:blur(121.6px);opacity:.6;pointer-events:none;
}
.h2-topbar{
  position:relative;z-index:2;display:flex;align-items:center;justify-content:space-between;
  height:72px;padding:16px;
}
.h2-burger{display:flex;width:24px;height:24px;}
/* The laptop nav; hidden on phones, where the hamburger carries the same links. */
.h2-nav{display:none;}
.h2-burger svg{width:24px;height:24px;}
.h2-logo{position:absolute;left:50%;top:25px;transform:translateX(-50%);}
.h2-logo img{width:74px;height:23px;}
.h2-login{
  display:inline-flex;align-items:center;justify-content:center;height:32px;padding:0 12px;
  border-radius:9999px;color:#fff;font-size:14px;font-weight:500;line-height:18px;
  background:linear-gradient(90deg,rgba(255,255,255,.10),rgba(255,255,255,.20) 50%,rgba(255,255,255,.10));
  border:1px solid rgba(255,255,255,.20);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
}
.h2-searchbar{position:relative;z-index:2;padding:16px 16px 0;}
.h2-search{
  display:flex;align-items:center;gap:6px;height:48px;padding:6px 6px 6px 16px;border-radius:9999px;
  background:linear-gradient(90deg,rgba(255,255,255,.10),rgba(255,255,255,.20) 50%,rgba(255,255,255,.10));
  border:1px solid rgba(255,255,255,.20);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
}
.h2-search svg{flex:none;width:16px;height:16px;opacity:.4;}
.h2-search input{
  flex:1;min-width:0;height:20px;border:0;background:none;outline:none;color:#fff;
  font-size:14px;font-weight:500;line-height:18px;
}
.h2-search input::placeholder{color:rgba(255,255,255,.92);font-weight:500;}
.h2-search input::-webkit-search-cancel-button{filter:invert(1);opacity:.6;}

.h2-stage{position:relative;height:270px;}
.h2-stage-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;
  /* Figma's alpha mask (7858:79953): clear for the top 13.5%, then the photo comes in
     over the hero's own gradient, so the search bar sits in one continuous scene. */
  -webkit-mask-image:linear-gradient(180deg,transparent 13.5%,#000 100%);
          mask-image:linear-gradient(180deg,transparent 13.5%,#000 100%);}
.h2-stage-word{position:absolute;left:50%;top:42px;transform:translateX(-50%);width:202px;height:89px;
  filter:drop-shadow(0 1px 2px rgba(0,0,0,.25));margin:0;padding:0;}
.h2-dots{position:absolute;right:16px;top:215px;display:flex;align-items:center;gap:8px;}
.h2-dots i{width:8px;height:8px;border-radius:9999px;background:#fff;opacity:.5;transition:width .3s ease,opacity .3s ease;}
.h2-dots i.is-on{width:24px;opacity:1;}
.h2-strip{
  position:absolute;left:0;right:0;bottom:0;height:27px;margin:0;display:flex;align-items:center;
  justify-content:center;background:#083226;color:#CDD3CF;
  font-size:11px!important;font-weight:700!important;line-height:16px!important;letter-spacing:.55px;
  text-transform:uppercase;
}

/* ───────── category tabs ───────── */
/* globals.css sets overflow-x:hidden on <body>, which makes body a scroll container and
   stops position:sticky working inside it; clip hides the same overflow without that. */
body:has(.h2){overflow-x:clip!important;}

/* ───────── the categories and the search that joins them (7858:80302 → 8036:30214) ─────────
   One sticky category row. Once it has stuck, a fixed search bar (64) slides in over
   it: scrolling down the row slides up out of sight (search only, the design's last
   state); scrolling up it slides back under the search (64 + 138). Home2 writes the
   state to data-bar on both. Transform and opacity only — nothing in the page flow
   ever changes size — and every move is a transition, so a quick change of direction
   retargets smoothly instead of restarting. */
.h2-tabs-mark{display:block;height:0;}
.h2-tabs-row{
  position:sticky;top:0;z-index:5;
  transform:translate3d(0,0,0);opacity:1;will-change:transform,opacity;
  /* The drawer curve (fast start, long soft landing) on a longer run reads as a glide
     rather than a snap; opacity trails it so the row dissolves instead of popping. */
  transition:transform 420ms var(--km-ease-drawer,cubic-bezier(.32,.72,0,1)),opacity 320ms var(--km-ease-out,cubic-bezier(.23,1,.32,1));
}
.h2-tabs-row[data-bar="up"]{transform:translate3d(0,64px,0);}
.h2-tabs-row[data-bar="down"]{transform:translate3d(0,-100%,0);opacity:0;pointer-events:none;}
.h2-float{
  position:fixed;top:0;left:0;right:0;z-index:6;
  transform:translate3d(0,-100%,0);opacity:0;will-change:transform,opacity;
  transition:transform 420ms var(--km-ease-drawer,cubic-bezier(.32,.72,0,1)),opacity 260ms var(--km-ease-out,cubic-bezier(.23,1,.32,1));
}
.h2-float:not([data-bar="rest"]){transform:translate3d(0,0,0);opacity:1;}
.h2-float-search{height:64px;padding:8px 16px;background:#fff;box-shadow:0 1px 0 #EBEBEB,0 8px 24px rgba(28,36,31,.04);}
.h2-search.is-slim{
  height:48px;background:#F5F7F6;border:1px solid #E3E7E5;box-shadow:none;
}
.h2-search.is-slim input{color:#1C241F;}
.h2-search.is-slim input::placeholder{color:#6B746F;}
.h2-tabs-more svg.is-back{transform:rotate(180deg);}
@media (prefers-reduced-motion:reduce){
  .h2-float,.h2-tabs-row{transition-duration:1ms;}
}

.h2-tabs{
  position:relative;background:#fff;border-bottom:1px solid #EBEBEB;
}
.h2-tabs-scroll{
  display:flex;gap:16px;padding:24px 16px 0;overflow-x:auto;scrollbar-width:none;-ms-overflow-style:none;
}
.h2-tabs-scroll::-webkit-scrollbar{display:none;}
/* The tab widths are Figma's, so each label wraps onto the same two lines it does there. */
.h2-tab{
  flex:none;display:flex;flex-direction:column;align-items:center;gap:4px;
  border-radius:28px 28px 0 0;corner-shape:var(--k-corner);
}
.h2-tab.is-on{background:linear-gradient(180deg,#FFFFFF 0%,#EBF4EC 100%);}
.h2-tab img{width:32px;height:32px;filter:grayscale(1);opacity:.7;}
.h2-tab.is-on img{filter:none;opacity:1;}
.h2-tab-label{
  display:flex;align-items:flex-start;justify-content:center;width:100%;min-height:48px;
  padding:0 12px 12px;text-align:center;
  font-size:13px;font-weight:500;line-height:18px;letter-spacing:.25px;color:var(--ink-mute);
}
.h2-tab.is-on .h2-tab-label{font-weight:600;color:#000;}
.h2-tab-bar{width:100%;height:4px;border-radius:7px 7px 0 0;corner-shape:var(--k-corner);background:transparent;}
.h2-tab.is-on .h2-tab-bar{border-radius:4px;background:var(--green-bright);}
.h2-tabs-more{
  position:absolute;right:16px;top:23px;display:flex;align-items:center;justify-content:center;
  width:34px;height:34px;border-radius:9999px;background:#fff;border:1px solid #E5E7EB;
  box-shadow:-1px 1px 2px rgba(196,196,196,.10),-3px 2px 4px rgba(196,196,196,.09),-7px 5px 5px rgba(196,196,196,.05);
}
.h2-tabs-more svg{width:16px;height:16px;transition:transform .2s ease;}

/* ───────── therapist list ───────── */
.h2-list{display:flex;flex-direction:column;align-items:center;gap:24px;padding:32px 20px;}
.h2-note{
  margin:0!important;text-align:center;font-size:14px!important;font-weight:400!important;
  line-height:20px!important;color:var(--ink-soft)!important;
}
.h2-note-link{color:var(--green);font-weight:600;text-decoration:underline;}
.h2-viewall{
  display:inline-flex;align-items:center;justify-content:center;height:40px;padding:0 24px;
  border-radius:9999px;background:#F0F3F1;color:var(--ink);font-size:14px;font-weight:600;line-height:18px;
}
.h2-viewall:hover{background:#E6EBE8;}

/* ───────── therapist card (Koott new branding 10095:8335) ───────── */
.tc2{
  width:100%;display:flex;flex-direction:column;gap:16px;padding:6px;border-radius:24px;corner-shape:var(--k-corner);
  background:#fff;border:1px solid var(--line);overflow:hidden;
  box-shadow:0 2px 5px rgba(28,36,31,.02),0 9px 9px rgba(28,36,31,.02),0 20px 12px rgba(28,36,31,.02),0 36px 14px rgba(28,36,31,.01);
}
.tc2-head{display:flex;align-items:center;gap:8px;padding:8px 8px 0;}
.tc2-avatar{position:relative;flex:none;width:93px;display:flex;flex-direction:column;align-items:center;}
.tc2-photo{position:relative;display:grid;place-items:center;width:92px;height:92px;margin-bottom:-20px;}
/* Frame + photo, scaled per frame with the voice level (VoiceRing). */
.tc2-portrait{position:relative;z-index:1;display:grid;place-items:center;width:92px;height:92px;will-change:transform;}
/* Background-free cutout inside a quiet circle, as in the prototype. */
.tc2-face,.tc2-photo-fallback{
  grid-area:1/1;width:80px;height:80px;border-radius:9999px;object-fit:cover;object-position:50% 12%;background:#F5F5F5;
  padding:4px 4px 0;box-sizing:border-box;
}
.tc2-photo-fallback{display:flex;align-items:center;justify-content:center;color:var(--green);font-size:30px;font-weight:600;padding:0;}
.tc2-ring{grid-area:1/1;width:92px;height:92px;pointer-events:none;}
/* Play / pause (prototype): play is white→#dbdbdb; the pause gradient #dbdbdb→white is
   cross-faded in on ::after, the icons swap with a turn, and a soft halo breathes out
   while the voice plays. */
.tc2-play{
  position:relative;z-index:3;display:grid;place-items:center;width:42px;height:42px;padding:0;border-radius:9999px;
  background:linear-gradient(180deg,#fff 0%,#DBDBDB 100%);border:1px solid #F8F8F8;
  filter:drop-shadow(0 0 .5px rgba(148,148,148,.1)) drop-shadow(0 1px .5px rgba(148,148,148,.09)) drop-shadow(0 3px 1px rgba(148,148,148,.05));
  cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform 260ms cubic-bezier(.22,.75,.25,1);
}
.tc2-play::after{
  content:"";position:absolute;inset:0;border-radius:inherit;background:linear-gradient(180deg,#DBDBDB,#fff);
  opacity:0;transition:opacity 400ms ease;
}
.tc2-play::before{
  content:"";position:absolute;inset:-4px;border-radius:inherit;border:1px solid rgba(156,164,159,.4);
  opacity:0;transition:opacity 400ms ease;pointer-events:none;
}
.tc2.is-playing .tc2-play::after{opacity:1;}
.tc2.is-playing .tc2-play::before{opacity:1;animation:tc2-voice-halo 2.2s ease-out infinite;}
@keyframes tc2-voice-halo{0%{transform:scale(.92);opacity:.9;}100%{transform:scale(1.22);opacity:0;}}
.tc2-play:active{transform:scale(.92);}
.tc2-icon{
  position:relative;z-index:1;grid-area:1/1;display:flex;align-items:center;justify-content:center;width:24px;
  transition:opacity 260ms ease,transform 360ms cubic-bezier(.22,.75,.25,1);
}
.tc2-icon img{width:18px;height:18px;display:block;}
.tc2-icon--pause{opacity:0;transform:scale(.6) rotate(-45deg);}
.tc2.is-playing .tc2-icon--play{opacity:0;transform:scale(.6) rotate(45deg);}
.tc2.is-playing .tc2-icon--pause{opacity:1;transform:none;}
/* Play indicator: two soft rings pulse out of the button and a "Tap to listen" pill
   points at it. They stay until the voice note is played or the pill's ✕ is tapped,
   then fade away together (opacity only). */
.tc2-halo{position:absolute;inset:-1px;border-radius:9999px;pointer-events:none;opacity:1;transition:opacity .6s ease;}
.tc2-halo.is-fading{opacity:0;}
.tc2-halo::before,.tc2-halo::after{
  content:"";position:absolute;inset:0;border-radius:9999px;border:1.5px solid #4C9F62;opacity:0;
  will-change:transform,opacity;animation:tc2Pulse 1.8s cubic-bezier(.2,.6,.3,1) infinite;
}
.tc2-halo::after{animation-delay:.9s;}
@keyframes tc2Pulse{0%{transform:scale(1);opacity:.55;}100%{transform:scale(1.7);opacity:0;}}
.tc2-hint{
  position:absolute;left:calc(50% + 29px);bottom:9px;z-index:2;display:flex;align-items:center;height:24px;padding:0 10px;
  border-radius:9999px;background:#1C5A3E;color:#fff;font-size:12px;font-weight:600;line-height:16px;white-space:nowrap;
  box-shadow:0 4px 12px rgba(28,90,62,.18);opacity:1;transform:translate3d(0,0,0);
  gap:6px;padding-right:4px;
  transition:opacity .3s ease,transform .3s var(--km-ease-out,cubic-bezier(.23,1,.32,1));animation:tc2HintIn .45s cubic-bezier(.2,.8,.2,1) both;
}
.tc2-hint-x{
  position:relative;display:flex;align-items:center;justify-content:center;width:18px;height:18px;padding:0;
  border:0;border-radius:9999px;background:rgba(255,255,255,.16);cursor:pointer;-webkit-tap-highlight-color:transparent;
  transition:background-color 150ms ease,transform 160ms var(--km-ease-out,cubic-bezier(.23,1,.32,1));
}
/* A bigger hit area than the 18 px circle it draws. */
.tc2-hint-x::after{content:"";position:absolute;inset:-10px;}
.tc2-hint-x:active{transform:scale(.9);}
@media (hover:hover) and (pointer:fine){.tc2-hint-x:hover{background:rgba(255,255,255,.28);}}
.tc2-hint-x:focus-visible{outline:2px solid #fff;outline-offset:1px;}
.tc2-hint::before{
  content:"";position:absolute;left:-4px;top:50%;width:8px;height:8px;margin-top:-4px;background:#1C5A3E;border-radius:1.5px;transform:rotate(45deg);
}
.tc2-hint.is-fading{opacity:0;transform:translate3d(-4px,0,0);pointer-events:none;}
@keyframes tc2HintIn{from{opacity:0;transform:translate3d(-6px,0,0);}to{opacity:1;transform:translate3d(0,0,0);}}
/* The circular waveform (VoiceRing) sits over the portrait ring while the voice plays. */
/* max-width:none — globals.css caps every svg at its container (the 92 px photo), which
   squeezed the 124 px ring down behind the portrait. */
.tc2-wave{
  position:absolute;top:50%;left:50%;z-index:0;overflow:visible;pointer-events:none;
  width:124px;height:124px;
  opacity:0;transform:translate(-50%,-50%) scale(.9);
  transition:opacity 500ms ease,transform 700ms cubic-bezier(.22,.75,.25,1);
}
/* svg:not(:root) in the reset outranks one class, hence the element in the selector. */
.tc2 svg.tc2-wave{max-width:none;max-height:none;}
.tc2-wave.is-playing{opacity:1;transform:translate(-50%,-50%) scale(1);}
/* A shade darker and a touch thicker than the prototype's, so the ring reads on a small
   phone screen and on the card's white. */
.tc2-wave .tick{stroke:#C4CCC7;stroke-width:1.6;stroke-linecap:round;transition:stroke 400ms ease;}
.tc2-wave .tick.is-played{stroke:#4C9F62;}
@media (prefers-reduced-motion:reduce){
  .tc2-halo::before,.tc2-halo::after,.tc2-hint,.tc2.is-playing .tc2-play::before{animation:none;}
}
.tc2-who{display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-width:0;padding:0 4px;}
.tc2-name{padding:0 6px;font-size:18px;font-weight:600;line-height:24px;color:var(--ink);}
.tc2-role{
  max-width:100%;padding:2px 6px;border-radius:8px 0 0 8px;corner-shape:var(--k-corner);background:linear-gradient(90deg,#F3F3F3,#fff);
  font-size:14px;font-weight:600;line-height:20px;color:#6B746F;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
}
.tc2-body{display:flex;flex-direction:column;gap:16px;padding:0 8px;}
.tc2-row{position:relative;display:flex;align-items:center;gap:16px;}
.tc2-tags{position:relative;flex:1;min-width:0;}
/* The pills slide under a white fade on both edges, as the design draws them. */
.tc2-tags::before,.tc2-tags::after{content:"";position:absolute;top:-2px;bottom:-2px;z-index:1;pointer-events:none;}
.tc2-tags::before{left:-14px;width:24px;background:linear-gradient(270deg,rgba(255,255,255,0),#fff 82%);}
.tc2-tags::after{right:-1px;width:40px;background:linear-gradient(90deg,rgba(255,255,255,0),#fff 80%);}
.tc2-tags-row{display:flex;align-items:center;overflow-x:auto;scrollbar-width:none;-ms-overflow-style:none;padding-right:24px;user-select:none;-webkit-user-select:none;}
.tc2-tags-row::-webkit-scrollbar{display:none;}
/* Marquee: two identical sets in a track that slides by one set (−50%), linear and
   endless, so the seam never shows. Each set carries its trailing gap as padding so
   both halves are exactly the same width. */
.tc2-tags-track{display:flex;flex:none;}
.tc2-tags-set{display:flex;flex:none;align-items:center;gap:8px;}
.tc2-tags-row.is-marquee{overflow:hidden;padding-right:0;cursor:grab;touch-action:pan-y;}
.tc2-tags-row.is-dragging{cursor:grabbing;}
.tc2-tags-row.is-marquee .tc2-tags-set{padding-right:8px;}
/* Moved per frame from JS (drift, drag, fling), so no CSS animation here. */
.tc2-tags-row.is-marquee .tc2-tags-track{will-change:transform;}
.tc2-tag{
  flex:none;display:flex;align-items:center;height:26px;padding:0 10px;border-radius:9999px;border:1px solid var(--line);
  white-space:nowrap;font-size:13px;font-weight:600;line-height:19px;color:#6B746F;
}
.tc2-profile{
  flex:none;display:inline-flex;align-items:center;gap:2px;padding:8px 8px 8px 12px;border-radius:9999px;
  background:#fff;border:1px solid #F0F3F1;color:#6B746F;font-size:12px;font-weight:700;line-height:19px;
  filter:drop-shadow(0 0 .5px rgba(148,148,148,.1)) drop-shadow(0 1px .5px rgba(148,148,148,.09)) drop-shadow(0 3px 1px rgba(148,148,148,.05));
}
.tc2-profile img{width:16px;height:16px;}
.tc2-rule{display:block;height:1px;background:#F5F5F5;}
.tc2-rule.is-low{background:#EAEEEC;margin:0 -6px;}
.tc2-stats{display:flex;gap:6px;}
.tc2-stat{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;padding:8px;border-radius:8px;corner-shape:var(--k-corner);background:#F9FAFA;}
.tc2-stat-l{font-size:12px;font-weight:500;line-height:16px;color:#6B746F;}
.tc2-stat-v{display:flex;align-items:center;gap:2px;font-size:14px;font-weight:600;line-height:18px;color:var(--ink);white-space:nowrap;}
.tc2-stat-v small{font-size:11px;font-weight:600;line-height:1.3;letter-spacing:.88px;color:#9CA49F;}
.tc2-avail{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 12px 12px;}
.tc2-avail-l{flex:1;display:flex;flex-direction:column;gap:4px;min-width:0;padding:8px 0;}
.tc2-avail-label{font-size:13px;font-weight:500;line-height:19px;color:#6B746F;}
.tc2-bolt{position:relative;flex:none;width:14px;height:14px;animation:tc2-flash-glow 3.2s ease-in-out infinite;}
.tc2-bolt img{display:block;width:14px;height:14px;}
/* From the cards prototype: a soft highlight sweeps across the bolt, clipped to its shape. */
.tc2-bolt::after{
  content:"";position:absolute;inset:0;
  background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.85) 50%,transparent 70%) no-repeat;
  background-size:250% 100%;
  -webkit-mask:url('/design/card2/flash.svg') center/14px 14px no-repeat;mask:url('/design/card2/flash.svg') center/14px 14px no-repeat;
  animation:tc2-flash-sweep 3.2s ease-in-out infinite;
}
@keyframes tc2-flash-sweep{0%,55%{background-position:120% 0;}85%,100%{background-position:-20% 0;}}
@keyframes tc2-flash-glow{0%,55%,100%{filter:drop-shadow(0 0 0 rgba(52,199,89,0));}72%{filter:drop-shadow(0 0 2.5px rgba(52,199,89,.4));}}
.tc2-avail-row{display:flex;align-items:center;flex-wrap:wrap;gap:2px 4px;}
.tc2-avail-v{font-size:14px;font-weight:600;line-height:20px;color:var(--ink);white-space:nowrap;}
.tc2-slots{
  flex:none;margin-left:2px;padding:3px 5px;border-radius:9999px;white-space:nowrap;
  background:linear-gradient(180deg,#FFFFFF 0%,#E2F7E7 100%);box-shadow:inset 0 0 0 1px #46C57A;
  font-size:12px;font-weight:500;line-height:16px;color:var(--green);
}
.tc2-book{
  position:relative;overflow:hidden;flex:none;display:inline-flex;align-items:center;justify-content:center;height:40px;padding:0 20px;
  border-radius:9999px;color:#304500;font-size:14px;font-weight:700;line-height:20px;
  background:linear-gradient(180deg,#DDF89A 0%,#D1F46E 100%);box-shadow:inset 0 7px 12.6px rgba(255,255,255,.25);
}
/* From the cards prototype: a thin, blurred, skewed band of light crosses the button
   every 6 s (transform only), resting most of the cycle. */
.tc2-book::after{
  content:"";position:absolute;top:-20px;bottom:-20px;left:-50px;width:26px;pointer-events:none;
  background:rgba(255,255,255,.14);filter:blur(4px);transform:translateX(0) skewX(-25deg);opacity:0;
  animation:tc2-shimmer 6s ease-in-out infinite;
}
@keyframes tc2-shimmer{
  0%,78%{transform:translateX(0) skewX(-25deg);opacity:0;}
  86%{opacity:1;}
  100%{transform:translateX(180px) skewX(-25deg);opacity:0;}
}
@media (hover:hover) and (pointer:fine){.tc2-book:hover{background:linear-gradient(180deg,#D6F48A 0%,#C8EE5C 100%);}}
@media (prefers-reduced-motion:reduce){.tc2-bolt,.tc2-bolt::after{animation:none;}}
@media (prefers-reduced-motion:reduce){.tc2-book::after{animation:none;display:none;}}

/* Cards off screen (data-off, see TherapistCard2) hold every looping animation. */
.tc2[data-off] *,.tc2[data-off] *::before,.tc2[data-off] *::after{animation-play-state:paused!important;}

/* ───────── how it works ───────── */
.h2-how{display:flex;flex-direction:column;gap:24px;padding:40px 0;overflow:hidden;}
.h2-how-head{display:flex;flex-direction:column;gap:12px;padding:0 16px;}
.h2-eyebrow{
  margin:0!important;font-size:11px!important;font-weight:600!important;line-height:16px!important;
  letter-spacing:.55px;text-transform:uppercase;color:var(--green)!important;
}
.h2-h2{
  margin:0!important;font-family:inherit!important;font-size:24px!important;font-weight:600!important;
  line-height:32px!important;letter-spacing:-.24px!important;color:var(--ink)!important;
}
.h2-how .h2-h2{color:#3D4842!important;}
.h2-steps{display:flex;gap:12px;padding:0 16px;overflow-x:auto;scrollbar-width:none;-ms-overflow-style:none;}
.h2-steps::-webkit-scrollbar{display:none;}
.h2-step{
  flex:none;width:272px;display:flex;flex-direction:column;gap:16px;padding:6px 6px 16px;
  border-radius:24px;corner-shape:var(--k-corner);background:#fff;border:1px solid var(--line);
  box-shadow:0 1px 2px rgba(28,36,31,.04),0 3px 3px rgba(28,36,31,.03),0 8px 5px rgba(28,36,31,.02);
}
.h2-step-visual{
  position:relative;height:140px;border-radius:16px;corner-shape:var(--k-corner);overflow:hidden;
  background:linear-gradient(180deg,#F0FBED 0%,#FFFFFF 100%);
}
.h2-step-photo{width:100%;height:100%;object-fit:cover;}
.h2-step-play{
  position:absolute;left:107px;top:48px;display:flex;align-items:center;justify-content:center;
  width:44px;height:44px;border-radius:9999px;background:#fff;
}
.h2-step-play svg{width:22px;height:22px;}
.h2-faces{position:absolute;left:12px;top:37px;width:234px;height:67px;}
.h2-face{position:absolute;border-radius:50%;object-fit:cover;border:3.14px solid #fff;}
.h2-face.f1{left:0;top:9px;width:48px;height:48px;opacity:.6;filter:blur(5.2px);}
.h2-face.f2{left:42px;top:6px;width:54px;height:54px;opacity:.8;filter:blur(2.8px);}
.h2-face.f3{left:84px;top:0;width:67px;height:67px;border-width:3.88px;z-index:2;}
.h2-face.f4{left:138px;top:6px;width:54px;height:54px;opacity:.8;filter:blur(2.8px);}
.h2-face.f5{left:180px;top:9px;width:48px;height:48px;opacity:.6;filter:blur(5.2px);}
.h2-cursor{position:absolute;left:129px;top:81px;width:37px;height:37px;z-index:3;}
.h2-days{position:absolute;left:16px;top:29px;display:flex;align-items:center;gap:8.44px;}
.h2-day{
  display:flex;flex-direction:column;align-items:center;gap:2.1px;padding:10.5px 12.7px;
  border-radius:8.44px;corner-shape:var(--k-corner);background:#fff;
}
.h2-day-n{font-size:12.65px;font-weight:500;line-height:16.9px;color:var(--ink-soft);}
.h2-day-d{font-size:18.98px;font-weight:600;line-height:25.3px;letter-spacing:-.09px;color:var(--ink);}
.h2-day.is-on{
  gap:5.3px;padding:12px 14px;border-radius:12px;corner-shape:var(--k-corner);border:2px solid #39AC71;
  background:linear-gradient(180deg,#FFFFFF 0%,#EAF3ED 100%);
  box-shadow:0 4px 12px rgba(28,36,31,.04),0 16px 24px rgba(28,36,31,.04);
}
.h2-day.is-on .h2-day-n{font-size:15.98px;line-height:21.3px;color:var(--ink);}
.h2-day.is-on .h2-day-d{font-size:23.96px;line-height:32px;letter-spacing:-.12px;color:var(--green);}
.h2-step-text{display:flex;flex-direction:column;gap:6px;padding:0 12px;}
.h2-step-no{
  align-self:flex-start;padding:3px 8px;border-radius:9999px;
  background:linear-gradient(180deg,#FFFFFF 0%,#E2F7E7 100%);box-shadow:inset 0 0 0 1px #46C57A;
  font-size:11px;font-weight:600;line-height:16px;letter-spacing:.55px;text-transform:uppercase;color:var(--green);
}
.h2-step-title{
  margin:0!important;font-family:inherit!important;font-size:18px!important;font-weight:600!important;
  line-height:24px!important;letter-spacing:-.09px!important;color:var(--ink)!important;
}
.h2-step-body{margin:0!important;font-size:14px!important;font-weight:400!important;line-height:20px!important;color:var(--ink-soft)!important;}

/* ───────── FAQ ───────── */
.h2-faq{display:flex;flex-direction:column;gap:20px;padding:48px 16px;}
.h2-faq-list{border-radius:24px;corner-shape:var(--k-corner);background:#fff;border:1px solid var(--line);padding:4px 20px;}
.h2-q{display:flex;flex-direction:column;gap:8px;padding:18px 0;}
.h2-q + .h2-q{border-top:1px solid var(--line);}
.h2-q-row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;}
.h2-q-row span{flex:1;min-width:0;font-size:16px;font-weight:500;line-height:24px;color:var(--ink);}
.h2-q-row svg{flex:none;width:20px;height:20px;transition:transform .2s ease;}
.h2-q.is-open .h2-q-row svg{transform:rotate(180deg);}
.h2-q-a{margin:0!important;font-size:14px!important;font-weight:400!important;line-height:20px!important;color:var(--ink-soft)!important;}

/* ───────── next step ───────── */
.h2-cta-wrap{position:relative;padding:0 16px;background:linear-gradient(180deg,#FFFFFF 0%,#FFFFFF 60%,#083226 60%,#083226 100%);}
.h2-cta{
  display:flex;flex-direction:column;justify-content:space-between;gap:24px;height:301px;
  padding:40px 24px 24px;border-radius:24px;corner-shape:var(--k-corner);overflow:hidden;text-align:center;
  background:linear-gradient(180deg,rgba(6,51,39,.72) 0%,rgba(6,51,39,.35) 100%),#063327 url('/design/home2/hero-landscape.webp') center/cover no-repeat;
}
.h2-cta-text{display:flex;flex-direction:column;gap:8px;}
.h2-cta-title{
  margin:0!important;font-family:inherit!important;font-size:24px!important;font-weight:600!important;
  line-height:32px!important;letter-spacing:-.24px!important;color:#fff!important;
}
.h2-cta-body{margin:0!important;font-size:14px!important;font-weight:400!important;line-height:20px!important;color:#fff!important;}
.h2-cta-buttons{display:flex;flex-direction:column;align-items:center;gap:8px;}
.h2-cta-btn{
  display:flex;align-items:center;justify-content:center;width:100%;height:48px;padding:0 28px;
  border-radius:9999px;background:#fff;border:1px solid var(--line);color:var(--ink);
  font-size:16px;font-weight:600;line-height:20px;
  box-shadow:0 1px 2px rgba(28,36,31,.04),0 3px 3px rgba(28,36,31,.03),0 8px 5px rgba(28,36,31,.02);
}
.h2-cta-note{margin:0!important;font-size:12px!important;font-weight:500!important;line-height:16px!important;color:#fff!important;}

/* ───────── slide-in menu ───────── */
.h2-menu-wrap{position:fixed;inset:0;z-index:70;display:flex;}
.h2-menu-veil{
  position:absolute;inset:0;border:0;padding:0;background:rgba(13,20,15,.70);cursor:pointer;
  animation:h2-veil-in 320ms var(--km-ease-out,cubic-bezier(.23,1,.32,1)) both;
}
.h2-menu-panel{
  position:relative;z-index:2;width:323px;max-width:85vw;height:100%;background:#fff;display:flex;
  flex-direction:column;will-change:transform;
  box-shadow:12px 0 40px rgba(13,20,15,.18);
  animation:h2-slide-in 420ms var(--km-ease-drawer,cubic-bezier(.32,.72,0,1)) both;
}
.h2-menu-wrap[data-closing] .h2-menu-veil{animation:h2-veil-out 260ms var(--km-ease-out,cubic-bezier(.23,1,.32,1)) both;}
.h2-menu-wrap[data-closing] .h2-menu-panel{animation:h2-slide-out 280ms var(--km-ease-drawer,cubic-bezier(.32,.72,0,1)) both;}
.h2-menu-wrap[data-closing]{pointer-events:none;}
/* The links follow the panel in, a beat apart. */
.h2-menu-item{animation:h2-item-in 420ms var(--km-ease-out,cubic-bezier(.23,1,.32,1)) both;animation-delay:calc(90ms + var(--i,0) * 35ms);}
@keyframes h2-slide-in{from{transform:translate3d(-100%,0,0);}to{transform:none;}}
@keyframes h2-slide-out{from{transform:none;}to{transform:translate3d(-100%,0,0);}}
@keyframes h2-veil-in{from{opacity:0;}to{opacity:1;}}
@keyframes h2-veil-out{from{opacity:1;}to{opacity:0;}}
@keyframes h2-item-in{from{opacity:0;transform:translate3d(-12px,0,0);}to{opacity:1;transform:none;}}
@media (prefers-reduced-motion:reduce){
  .h2-menu-veil,.h2-menu-panel,.h2-menu-item,.h2-menu-wrap[data-closing] .h2-menu-veil,.h2-menu-wrap[data-closing] .h2-menu-panel{animation:none;}
}
.h2-menu-head{
  display:flex;align-items:center;justify-content:space-between;height:72px;padding:24px 16px;
  border-bottom:1px solid var(--line);
}
.h2-menu-logo img{width:74px;height:23px;}
.h2-menu-x{display:flex;width:20px;height:20px;}
.h2-menu-x svg{width:20px;height:20px;}
.h2-menu-links{flex:1;overflow-y:auto;padding:12px 20px 0;}
.h2-menu-item{display:flex;flex-direction:column;}
.h2-menu-chev{transition:transform 300ms var(--km-ease-out,cubic-bezier(.23,1,.32,1));}
.h2-menu-row[aria-expanded="true"] .h2-menu-chev{transform:rotate(180deg);}
/* Opens by height without measuring: the grid row goes from 0fr to 1fr. */
.h2-menu-subwrap{display:grid;grid-template-rows:0fr;opacity:0;transition:grid-template-rows 320ms var(--km-ease-out,cubic-bezier(.23,1,.32,1)),opacity 220ms ease;}
.h2-menu-subwrap[data-open]{grid-template-rows:1fr;opacity:1;}
.h2-menu-clip{min-height:0;overflow:hidden;}
.h2-menu-rule{height:1px;background:var(--line);}
.h2-menu-row{
  display:flex;align-items:center;gap:12px;width:100%;padding:18px 0;text-align:left;
  font-size:24px;font-weight:600;line-height:32px;letter-spacing:-.24px;color:#3D4842;
}
.h2-menu-row span{flex:1;min-width:0;}
.h2-menu-row svg{flex:none;width:22px;height:22px;}
.h2-menu-sub{display:flex;flex-direction:column;gap:16px;padding:0 0 18px;margin-top:-4px;}
.h2-menu-sub a{font-size:16px;font-weight:400;line-height:24px;color:var(--ink-soft);}

.h2-stage-word img{display:block;width:100%;height:100%;}

/* ───────── help card (Figma "Help" 8029:23975) ───────── */
.h2-helpwrap{display:flex;justify-content:center;padding:0 16px 8px;}
.h2-help{
  display:flex;align-items:center;gap:14px;width:100%;padding:16px;
  border-radius:24px;corner-shape:var(--k-corner);background:#F5F7F6;
}
.h2-help-tile{
  flex:none;display:flex;align-items:center;justify-content:center;width:44px;height:44px;
  border-radius:14px;corner-shape:var(--k-corner);background:#fff;
}
.h2-help-tile svg{width:22px;height:22px;}
.h2-help-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;}
.h2-help-title{font-size:16px;font-weight:600;line-height:24px;color:var(--ink);}
.h2-help-body{font-size:14px;font-weight:400;line-height:20px;color:var(--ink-soft);}
.h2-help-btn{
  flex:none;display:inline-flex;align-items:center;justify-content:center;height:32px;min-width:57px;padding:0 12px;
  border-radius:9999px;background:#fff;box-shadow:inset 0 0 0 1px var(--line),
    0 1px 2px rgba(28,36,31,.04),0 3px 3px rgba(28,36,31,.03),0 8px 5px rgba(28,36,31,.02),0 14px 5px rgba(28,36,31,.01);
  font-size:14px;font-weight:600;line-height:18px;color:var(--ink);
}

/* ───────── why people trust Koott (Figma "Trust" 8029:23898) ───────── */
.h2-trust{padding:40px 16px 0;}
.h2-trust-panel{
  display:flex;flex-direction:column;gap:24px;padding:28px 20px 24px;border-radius:32px;corner-shape:var(--k-corner);
  background:linear-gradient(180deg,#F0FBED 0%,#EAF3ED 55%,#FFFFFF 100%);
}
.h2-trust-points{display:flex;flex-direction:column;gap:20px;}
.h2-point{display:flex;gap:14px;}
.h2-point-tile{
  flex:none;display:flex;align-items:center;justify-content:center;width:40px;height:40px;
  border-radius:12px;corner-shape:var(--k-corner);background:#fff;
}
.h2-point-tile svg{width:20px;height:20px;}
.h2-point-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;}
.h2-point-title{font-size:16px;font-weight:600;line-height:24px;color:var(--ink);}
.h2-point-body{font-size:14px;font-weight:400;line-height:20px;color:var(--ink-soft);}
.h2-trust-stats{display:flex;gap:8px;}
.h2-trust-stat{
  flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;padding:14px 16px;
  border-radius:20px;corner-shape:var(--k-corner);background:#fff;
}
.h2-trust-value{font-size:18px;font-weight:600;line-height:24px;color:var(--ink);}
.h2-trust-label{font-size:12px;font-weight:400;line-height:16px;color:var(--ink-soft);}
/* The reviews scroll sideways, as they do in the Figma: two cards are 556 wide
   inside a 330 panel. */
.h2-reviews{
  display:flex;gap:12px;overflow-x:auto;scrollbar-width:none;
  margin:0 -20px;padding:0 20px;scroll-snap-type:x mandatory;
}
.h2-reviews::-webkit-scrollbar{display:none;}
.h2-review{
  flex:none;width:272px;display:flex;flex-direction:column;gap:12px;padding:16px;
  border-radius:20px;corner-shape:var(--k-corner);background:#fff;scroll-snap-align:start;
}
.h2-stars{display:flex;gap:2px;}
.h2-stars svg{width:14px;height:14px;}
.h2-review-text{margin:0!important;font-size:14px!important;font-weight:400!important;line-height:20px!important;color:#3D4842!important;}
.h2-review-by{display:flex;gap:4px;}
.h2-review-name{font-size:14px;font-weight:600;line-height:20px;color:var(--ink);}
.h2-review-place{font-size:14px;font-weight:400;line-height:20px;color:var(--ink-soft);}

/* ───────── tablet and laptop ─────────
   The 402 px phone screen above is the design. Nothing here redraws it: every component
   keeps the size Figma gives it, and the page is only given more room — a shared content
   width so the bands line up, as many therapist cards per row as fit at their real width,
   and the menu's own links in the bar once there is space for them. */
@media (min-width:768px){
  .h2{--h2-gutter:32px;--h2-content:744px;--h2-cardgap:24px;--h2-cardmin:320px;}
  .h2-hero-glow{left:50%;transform:translateX(-50%);width:900px;}
  .h2-topbar{height:84px;padding:20px var(--h2-gutter);}
  .h2-logo{top:30px;}
  .h2-logo img{width:92px;height:28px;}
  .h2-searchbar{padding:20px var(--h2-gutter) 0;display:flex;justify-content:center;}
  .h2-search{width:100%;max-width:560px;height:52px;}
  .h2-stage{height:360px;}
  .h2-stage-word{top:64px;width:260px;height:115px;}
  .h2-dots{top:auto;bottom:60px;right:var(--h2-gutter);}
  .h2-strip{height:32px;font-size:12px!important;}
  .h2-tabs-scroll{justify-content:center;padding:24px var(--h2-gutter) 0;gap:24px;}
  .h2-tabs-more{display:none;}
  .h2-float-search{display:flex;justify-content:center;padding:8px var(--h2-gutter);}

  /* The card keeps its Figma width (362) and is never stretched past it. The row fits as
     many as the viewport holds — two on a tablet, four at most — and on a narrow tablet
     the card shrinks a little rather than leaving one card alone in an empty row. */
  .h2-list{
    display:grid;grid-template-columns:repeat(auto-fill,minmax(var(--h2-cardmin),1fr));
    justify-content:center;align-items:start;gap:var(--h2-cardgap);
    padding:40px var(--h2-gutter);margin:0 auto;
    max-width:calc(4*362px + 3*var(--h2-cardgap) + 2*var(--h2-gutter));
  }
  /* The column may be wider than the card; the card stays 362 and sits in the middle of it.
     (A 362 px max on the column itself would make auto-fill count columns at 362 and drop a
     768 px tablet to one card a row.) */
  .h2-list .tc2{justify-self:center;max-width:362px;}
  .h2-note,.h2-viewall{grid-column:1 / -1;justify-self:center;}

  /* Each step's artwork sits at fixed offsets inside the 272-wide Figma card, so the card
     keeps that width and the row wraps instead of scrolling. (As a centred scroller it
     put step 1 at -36 px — off the left edge, where scrolling could not reach it.) */
  .h2-how{padding:64px 0;}
  .h2-how-head{padding:0 var(--h2-gutter);align-items:center;text-align:center;}
  .h2-steps{
    flex-wrap:wrap;justify-content:center;overflow:visible;
    gap:16px;padding:0 var(--h2-gutter);
  }

  /* One content width for every band under the cards, so their edges line up. */
  .h2-helpwrap{padding:0 var(--h2-gutter) 16px;}
  .h2-help{max-width:var(--h2-content);}
  .h2-trust{padding:56px var(--h2-gutter) 0;display:flex;justify-content:center;}
  .h2-trust-panel{width:100%;max-width:var(--h2-content);padding:32px;}
  .h2-trust-points{flex-direction:row;gap:24px;}
  .h2-point{flex:1;min-width:0;}
  .h2-reviews{margin:0;padding:0;overflow:visible;}
  .h2-review{flex:1;min-width:0;width:auto;}
  .h2-faq{padding:64px var(--h2-gutter);align-items:center;}
  .h2-faq .h2-h2,.h2-faq-list{width:100%;max-width:var(--h2-content);}
  .h2-cta-wrap{padding:0 var(--h2-gutter);}
  .h2-cta{width:100%;max-width:var(--h2-content);margin:0 auto;height:320px;}
  .h2-cta-btn{width:auto;min-width:280px;align-self:center;}
}

@media (min-width:1100px){
  /* A column floor of 356 keeps every desktop card at its full 362: the row only takes
     another card once that card can be full size, instead of squeezing four to 351. A
     tablet needs the lower floor above, where shrinking is better than one card alone. */
  /* One page width on a laptop and up: 1200, the next standard step above the 900 the
     bands from "How it works" down used to have. The bar's contents, the card grid
     (three full-size cards a row) and every band line up on it; backgrounds still run
     edge to edge. --h2-edge is the side padding that centres 1200 in the viewport. */
  .h2{
    --h2-gutter:56px;--h2-page:1200px;--h2-content:var(--h2-page);--h2-cardgap:28px;--h2-cardmin:356px;
    --h2-edge:max(var(--h2-gutter),calc((100% - var(--h2-page)) / 2));
  }
  .h2-topbar{height:88px;padding-left:var(--h2-edge);padding-right:var(--h2-edge);}
  .h2-dots{right:var(--h2-edge);}
  /* The bar is wide enough for the menu's links, so the hamburger is not needed. */
  .h2-burger{display:none;}
  .h2-logo{position:static;transform:none;margin-right:auto;}
  .h2-nav{
    display:flex;align-items:center;gap:32px;position:absolute;left:50%;top:50%;
    transform:translate(-50%,-50%);
  }
  .h2-nav a{
    color:rgba(255,255,255,.86);font-size:15px;font-weight:500;line-height:20px;white-space:nowrap;
    transition:color .15s ease;
  }
  .h2-nav a:hover{color:#fff;}
  .h2-login{height:38px;padding:0 18px;font-size:15px;}
  .h2-stage{height:420px;}
  .h2-stage-word{top:86px;width:300px;height:132px;}
  /* Columns at the card's own 362, spread so the outer cards sit on the page edges. */
  .h2-list{
    padding:56px var(--h2-gutter);max-width:calc(var(--h2-page) + 2 * var(--h2-gutter));
    grid-template-columns:repeat(auto-fill,362px);justify-content:space-between;
  }
  .h2-how-head,.h2-steps{max-width:calc(var(--h2-page) + 2 * var(--h2-gutter));margin-left:auto;margin-right:auto;}
  .h2-steps{gap:24px;}
  .h2-how .h2-h2,.h2-faq .h2-h2,.h2-trust .h2-h2{font-size:32px!important;line-height:40px!important;letter-spacing:-.32px!important;}
  .h2-cta{height:340px;}
  .h2-cta-title{font-size:32px!important;line-height:40px!important;}
  .h2-cta-body{font-size:16px!important;line-height:24px!important;}
}

/* ───────── follow-up sheet ─────────
   Figma "Follow-up · A · Quick rebook" (8087:4633), drawn at 402: veil 70% ink, the
   close 34 round floating 10 above the sheet's right edge (16 in), sheet r24 top,
   pad 8/16/34, gap 20; content pad 12 0, gap 20; photo 56; slots gap 8, pad 16; the
   bottom pad 12 0, gap 12, the 48 green button and the "Book another therapist" link. */
.fu{position:fixed;inset:0;z-index:1000;display:flex;align-items:flex-end;justify-content:center;font-family:'Figtree',ui-sans-serif,system-ui,sans-serif;}
.fu *,.fu *::before,.fu *::after{box-sizing:border-box;}
.fu-veil{position:absolute;inset:0;border:0;padding:0;margin:0;background:rgba(13,20,15,.7);cursor:pointer;}
.fu-col{position:relative;width:100%;display:flex;flex-direction:column;align-items:flex-end;gap:10px;}
.fu-x{
  width:34px;height:34px;flex:none;display:inline-flex;align-items:center;justify-content:center;margin-right:16px;
  border:0;border-radius:9999px;padding:0;cursor:pointer;
  background:rgba(255,255,255,.2);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);
}
.fu-sheet{
  width:100%;display:flex;flex-direction:column;gap:20px;padding:8px 16px 34px;
  background:#fff;border-radius:24px 24px 0 0;corner-shape:var(--k-corner);outline:none;
  max-height:calc(92vh - 44px);max-height:calc(92dvh - 44px);overflow-y:auto;overscroll-behavior:contain;
}
.fu-grip{display:block;width:36px;height:4px;border-radius:9999px;background:#CDD3CF;align-self:center;flex:none;}
.fu-content{display:flex;flex-direction:column;gap:20px;padding:12px 0;}
.fu-who{display:flex;align-items:center;gap:14px;min-width:0;}
.fu-photo{width:56px;height:56px;flex:none;border-radius:9999px;object-fit:cover;background:#F0F3F1;}
.fu-photo.is-blank{display:inline-flex;align-items:center;justify-content:center;font-size:22px;font-weight:600;color:#2E7D5A;}
.fu-who-text{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1 1 auto;}
.fu-name{font-size:16px;line-height:24px;font-weight:600;color:#1C241F;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.fu-seen{font-size:14px;line-height:20px;font-weight:400;color:#535E58;}
.fu-title:not(#_){
  margin:0!important;font-family:inherit!important;font-size:24px!important;line-height:32px!important;
  font-weight:600!important;color:#1C241F!important;
}
.fu-slots{display:flex;gap:8px;align-items:stretch;}
.fu-chip{
  flex:1 0 0;min-width:0;display:flex;flex-direction:column;align-items:center;gap:2px;padding:16px;margin:0;
  background:#fff;border:1px solid #E3E7E5;border-radius:16px;corner-shape:var(--k-corner);cursor:pointer;font-family:inherit;white-space:nowrap;
}
.fu-chip.is-on{
  padding:15.5px;border:1.5px solid #39AC71;border-radius:12px;corner-shape:var(--k-corner);
  background:linear-gradient(180deg,#FFFFFF 0%,#EAF3ED 100%);
}
.fu-chip-day{font-size:11px;line-height:16px;font-weight:600;text-transform:uppercase;color:#535E58;}
.fu-chip-time{font-size:14px;line-height:20px;font-weight:600;color:#1C241F;}
.fu-chip.is-on .fu-chip-day,.fu-chip.is-on .fu-chip-time{color:#2E7D5A;}
.fu-chip:focus-visible,.fu-go:focus-visible,.fu-another:focus-visible,.fu-x:focus-visible{outline:2px solid #39AC71;outline-offset:2px;}
.fu-bottom{display:flex;flex-direction:column;gap:12px;padding:12px 0;}
.fu-go{
  display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:48px;padding:0 28px;
  border-radius:9999px;border:1px solid rgba(255,255,255,.4);text-decoration:none;
  font-size:16px;line-height:20px;font-weight:600;color:#fff!important;white-space:nowrap;
  background:linear-gradient(180deg,#5DC189 0%,#39AC71 100%);
  box-shadow:0 1px 3px rgba(15,72,54,.08),0 11px 7px rgba(15,72,54,.04),0 19px 8px rgba(15,72,54,.02),inset 0 7px 7.2px rgba(255,255,255,.25);
}
.fu-another{
  display:block;width:100%;padding:14px 0 4px;margin:0;border:0;background:none;cursor:pointer;text-align:center;
  font-family:inherit;font-size:14px;line-height:20px;font-weight:600;color:#535E58;
}
/* A bottom sheet across a laptop is just a stripe, so from 1024 it is a centred card. */
@media (min-width:1024px){
  .fu{align-items:center;}
  .fu-sheet{border-radius:24px;corner-shape:var(--k-corner);}
}
@media (prefers-reduced-motion:no-preference){
  .fu-col{animation:fu-up .26s cubic-bezier(.2,.8,.2,1);}
  .fu-veil{animation:fu-fade .22s ease;}
}
@keyframes fu-up{from{transform:translateY(16px);opacity:0;}to{transform:none;opacity:1;}}
@keyframes fu-fade{from{opacity:0;}to{opacity:1;}}

/* ───────── tracking ─────────
   globals.css sets letter-spacing on body text (0.01em) and paragraphs (-0.5px) with
   !important, which would flatten the design's own tracking. These rules clear it and
   put back exactly the values the Figma text styles carry. */
.h2 :is(p,span,li,a,button,input,div,small):not(#_){letter-spacing:normal!important;}
.h2 .h2-strip:not(#_),.h2 .h2-eyebrow:not(#_),.h2 .h2-step-no:not(#_),.h2 .fu-chip-day:not(#_){letter-spacing:.55px!important;}
.h2 .h2-tab-label:not(#_){letter-spacing:.25px!important;}
.h2 .h2-h2:not(#_),.h2 .h2-cta-title:not(#_),.h2 .h2-menu-row:not(#_),.h2 .fu-title:not(#_){letter-spacing:-.24px!important;}
.h2 .tc2-stat-v small:not(#_){letter-spacing:.88px!important;}
.h2 .tc2-name:not(#_),.h2 .h2-step-title:not(#_),.h2 .h2-day-d:not(#_){letter-spacing:-.09px!important;}
.h2 .h2-day.is-on .h2-day-d:not(#_){letter-spacing:-.12px!important;}
`;
