/**
 * The two full-screen viewers on the therapist profile, from the Figma file "Koott 2.0",
 * section Therapist Profile:
 *
 *   Story viewer  7981:20859  — segments across the top, like a phone's stories
 *   Video viewer  8012:21196  — one video with a transport bar, swipe up for the next
 *
 * They are the same shell: a 370x678 card on #0D1310, a header inside it, and the book
 * bar under it. Only the header's middle and the card's foot differ, so both are drawn
 * from this one sheet.
 */

export const VIEWER2_CSS = `
.svw{
  --ink:var(--color-k-text-primary); --dark:var(--color-k-surface-media-dark); --bright:var(--color-k-border-brand); --tick:var(--k-green-400);
  position:fixed;inset:0;z-index:1200;display:flex;flex-direction:column;align-items:center;
  background:var(--dark);color:#fff;
  font-family:'Figtree',ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;
  -webkit-font-smoothing:antialiased;
  /* No long-press callout, text selection or image drag: a held story only pauses. */
  -webkit-touch-callout:none;-webkit-user-select:none;user-select:none;
  opacity:0;transition:opacity 260ms var(--km-ease-out,cubic-bezier(.23,1,.32,1));
}
.svw.is-in{opacity:1;}
/* The card settles in from a touch smaller, and drops back on close. */
.svw-stage{transform:scale(.96) translate3d(0,12px,0);transition:transform 360ms var(--km-ease-out,cubic-bezier(.23,1,.32,1));}
.svw.is-in .svw-stage{transform:none;}
.svw *,.svw *::before,.svw *::after{box-sizing:border-box;}
.svw :where(button){font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;}
.svw :is(p,h1,h2,h3,h4,h5,h6):not(#_){font-family:inherit!important;margin:0!important;}

.svw-stage{
  display:flex;flex-direction:column;align-items:center;width:100%;height:100%;
  padding:0 16px 16px;
}

/* ───────── the card the media plays in (370x678, r24) ───────── */
.svw-card{
  position:relative;display:flex;flex-direction:column;justify-content:space-between;
  width:100%;flex:1 1 auto;min-height:0;margin-top:8px;
  background:rgba(255,255,255,.10);border-radius:24px;corner-shape:var(--k-corner);overflow:hidden;
}
.svw-media{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#000;}
.svw-media{animation:svw-media-in 320ms var(--km-ease-out,cubic-bezier(.23,1,.32,1)) both;}
@keyframes svw-media-in{from{opacity:0;transform:scale(1.015);}to{opacity:1;transform:none;}}
.svw-media video,.svw-media iframe,.svw-media img{width:100%;height:100%;border:0;object-fit:contain;}
/* A story video is a picture to tap, never the browser's own video surface (no long-press
   menu, no native controls): every press lands on the tap layer above it. */
.svw.is-story .svw-media video,.svw.is-story .svw-media img{object-fit:cover;pointer-events:none;-webkit-touch-callout:none;}
.svw-fallback{display:flex;flex-direction:column;align-items:center;gap:12px;padding:24px;text-align:center;}
.svw-fallback p:not(#_){font-size:14px!important;line-height:20px!important;color:rgba(255,255,255,.72)!important;}

/* The tap surface: thirds for back / pause / next, and press-and-hold anywhere. */
.svw-taps{position:absolute;top:64px;left:0;right:0;bottom:0;z-index:2;touch-action:none;-webkit-tap-highlight-color:transparent;cursor:pointer;}
/* The pause mark a centre tap leaves in the middle of the picture. */
.svw-paused{
  position:absolute;left:50%;top:50%;z-index:2;display:flex;align-items:center;justify-content:center;
  width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:9999px;pointer-events:none;
  background:rgba(13,19,16,.45);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);
  opacity:0;transform:scale(.8);
  transition:opacity 200ms var(--km-ease-out,cubic-bezier(.23,1,.32,1)),transform 260ms var(--km-ease-out,cubic-bezier(.23,1,.32,1));
}
.svw-paused svg{width:26px;height:26px;}
.svw-paused.is-on{opacity:1;transform:scale(1);}
/* While a finger holds the story, the chrome steps aside so the picture shows clean. */
.svw-head,.svw-book{transition:opacity 220ms var(--km-ease-out,cubic-bezier(.23,1,.32,1));}
.svw.is-held .svw-head,.svw.is-held .svw-book{opacity:0;}

/* ───────── header inside the card (370x64, pad 12/16) ───────── */
.svw-head{
  position:relative;z-index:3;display:flex;align-items:center;justify-content:space-between;gap:16px;
  padding:12px 16px;background:linear-gradient(180deg,rgba(13,19,16,.92),rgba(13,19,16,0));
}
.svw-round{
  display:flex;align-items:center;justify-content:center;width:40px;height:40px;flex:none;
  border-radius:9999px;background:rgba(255,255,255,.20);backdrop-filter:blur(14.9px);
}
.svw-round svg{width:20px;height:20px;}
.svw-bars{display:flex;flex:1;gap:4px;padding:0 16px;}
.svw-bar{flex:1;height:3px;border-radius:2px;background:rgba(255,255,255,.35);overflow:hidden;}
.svw-bar em{display:block;width:100%;height:3px;border-radius:2px;background:#fff;transform:scaleX(0);transform-origin:0 50%;will-change:transform;}

/* ───────── the video viewer's transport (370x72, pad 24/16) ───────── */
.svw-transport{
  position:relative;z-index:3;display:flex;align-items:center;gap:16px;padding:24px 16px;
  background:linear-gradient(0deg,rgba(13,19,16,.92),rgba(13,19,16,0));
}
.svw-transport > button{flex:none;}
.svw-transport > button svg{width:24px;height:24px;}
.svw-track{position:relative;flex:1;height:11px;display:flex;align-items:center;cursor:pointer;}
.svw-track i{display:block;width:100%;height:3px;border-radius:2px;background:rgba(255,255,255,.30);}
.svw-track em{position:absolute;left:0;width:100%;height:3px;border-radius:2px;background:#fff;transform:scaleX(0);transform-origin:0 50%;will-change:transform;}
.svw-track b{position:absolute;width:10px;height:11px;border-radius:9999px;background:#fff;transform:translateX(-5px);}

/* ───────── who it is, and the way in (370x92) ───────── */
.svw-book{display:flex;align-items:center;gap:16px;width:100%;padding:24px 0;}
.svw-who{display:flex;align-items:center;gap:12px;flex:1;min-width:0;}
.svw-avatar{width:44px;height:44px;flex:none;border-radius:9999px;border:2px solid var(--bright);object-fit:cover;background:#1C241F;}
.svw-name{display:flex;align-items:center;gap:4px;min-width:0;}
.svw-name span{font-size:16px;font-weight:600;line-height:20px;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.svw-name svg{width:14px;height:14px;flex:none;color:var(--tick);}
.svw-cap{font-size:12px;font-weight:400;line-height:16px;color:rgba(255,255,255,.65);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.svw-go{
  display:flex;align-items:center;justify-content:center;height:40px;flex:none;padding:0 24px;border-radius:9999px;
  background:linear-gradient(180deg,#FFFFFF 0%,#EAF3ED 100%);color:var(--ink);
  font-size:14px;font-weight:600;line-height:18px;
  box-shadow:0 1px 3px rgba(15,72,54,.08),0 11px 7px rgba(15,72,54,.04),inset 0 7px 7.2px rgba(255,255,255,.25);
}

/* ───────── the hint under the video viewer ───────── */
/* globals.css sizes every p site-wide with !important, so this says it louder. */
.svw-hint:not(#_){display:flex;align-items:center;justify-content:center;gap:6px;padding-bottom:8px;
  font-size:12px!important;font-weight:400!important;line-height:16px!important;color:#fff!important;}
.svw-hint svg{width:20px;height:20px;opacity:.3;}

/* ───────── laptop ─────────
   The design is a phone screen. On a wide screen the card keeps a portrait shape in the
   middle of the dark page rather than stretching into a letterbox. */
@media (min-width:768px){
  .svw-stage{max-width:470px;padding:16px 16px 24px;}
  .svw-card{max-height:min(78vh,760px);}
}
@media (prefers-reduced-motion:reduce){
  .svw,.svw-stage,.svw-paused,.svw-head,.svw-book{transition:none;}
  .svw-stage{transform:none;}
  .svw-media{animation:none;}
}
`;
