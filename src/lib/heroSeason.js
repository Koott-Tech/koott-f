/**
 * Home hero's season (D11.2): the calm sky all year, the Christmas hero from
 * 1 Dec to 6 Jan in Asia/Kolkata, and `?hero=christmas` / `?hero=sky` to force
 * either. Also the hero's entrance state on <html>.
 *
 * The page never reads the season while rendering (the server's clock is not
 * the visitor's, and Home is an ISR page): the markup is the same for both
 * versions and CSS picks one from `html[data-k-hero]`. HERO_THEME_SCRIPT sets
 * it before the hero paints (app/page.js renders it as an inline script);
 * useHeroTheme (lib/useHeroTheme, client only) sets it after a client-side navigation and on pages without the
 * script (the logo's hat in the site header).
 *
 * The entrance (`html[data-k-hero-enter]`): 'wait' while the preloader or the
 * white loader covers the page, 'play' once it lifts, removed when it is done.
 * The same script drives it, so the hero never waits for the JS bundle.
 *
 * No React here: app/page.js (a server component) imports the script.
 */

export const HERO_THEMES = ['sky', 'christmas'];
export const HERO_THEME_ATTR = 'data-k-hero';
export const HERO_ENTER_ATTR = 'data-k-hero-enter';

/** Kolkata is UTC+5:30 all year (no daylight saving). */
const KOLKATA_OFFSET_MIN = 330;
/** After the preloader's release, the hero starts this much into the curtain's lift (1100 ms). */
export const HERO_LIFT_LEAD_MS = 350;
/** Whatever happens to the loaders, the hero plays by then. */
export const HERO_ENTER_CAP_MS = 9000;
/** The entrance's length (HomeHero.module.css: the last piece starts at 600 and takes 700). */
export const HERO_ENTRANCE_MS = 1400;

/** The calendar month (1–12) and day in Kolkata at `date`. */
export function kolkataMonthDay(date = new Date()) {
  const k = new Date(date.getTime() + KOLKATA_OFFSET_MIN * 60_000);
  return { month: k.getUTCMonth() + 1, day: k.getUTCDate() };
}

/** 1 Dec – 6 Jan, both days included, in Kolkata. */
export function isChristmasSeason(date = new Date()) {
  const { month, day } = kolkataMonthDay(date);
  return month === 12 || (month === 1 && day <= 6);
}

/** 'christmas' or 'sky' from a query string's `hero`, else null. */
export function heroOverride(search = '') {
  const v = new URLSearchParams(search).get('hero');
  return HERO_THEMES.includes(v) ? v : null;
}

/** The hero to show: the query's choice, else the season's. */
export function heroTheme({ date = new Date(), search = '' } = {}) {
  return heroOverride(search) || (isChristmasSeason(date) ? 'christmas' : 'sky');
}

/**
 * Runs inline in the page before the hero (ES5, no imports): the same rule as
 * heroTheme, then the entrance state. Under reduced motion there is no entrance.
 */
export const HERO_THEME_SCRIPT = `(function(){try{
var d=document.documentElement;
var q=(location.search.match(/[?&]hero=(christmas|sky)(?:&|#|$)/)||[])[1];
var k=new Date(Date.now()+${KOLKATA_OFFSET_MIN}*60000),m=k.getUTCMonth()+1,day=k.getUTCDate();
d.setAttribute('${HERO_THEME_ATTR}',q||((m===12||(m===1&&day<=6))?'christmas':'sky'));
if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
d.setAttribute('${HERO_ENTER_ATTR}','wait');
var hold=!!window.__koottSplashHold,done=false,mo;
var play=function(){if(done)return;done=true;if(mo)mo.disconnect();if(d.getAttribute('${HERO_ENTER_ATTR}')==='wait')d.setAttribute('${HERO_ENTER_ATTR}','play');};
var lifted=function(){return document.body&&document.body.classList.contains('loaded');};
var go=function(){if(hold)setTimeout(play,${HERO_LIFT_LEAD_MS});else play();};
if(lifted())go();else if(window.MutationObserver&&document.body){mo=new MutationObserver(function(){if(lifted()){mo.disconnect();go();}});mo.observe(document.body,{attributes:true,attributeFilter:['class']});}
setTimeout(play,${HERO_ENTER_CAP_MS});
}catch(e){}})();`;
