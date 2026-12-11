// The site frame (story 2.1; EXPERIENCE › Site chrome, Site frame). A route
// wears it through PageShell; the parts are also used on their own (Home and
// /lp open SiteMenu from their own bars). BackBar lives in composites.
//
// Client-safe (story 2.2): this file is imported by client components, so it
// leaves out the two server parts, PageShell ('@/components/site/PageShell')
// and SiteFooter ('@/components/site/SiteFooter/SiteFooter'), which read the
// footer's content on the server. Their client stand-ins are here.
export { FRAMES, HEADERS, LEGACY_GUTTERS, PAGE_SHELL_ATTR } from './PageShell/PageFrame';
export { ClientPageShell } from './PageShell/ClientPageShell';
export { SiteHeader, HEADER_VARIANTS } from './SiteHeader';
export { SiteMenu } from './SiteMenu';
export { SiteFooterView, footerContent } from './SiteFooter';
export { WhatsAppButton, trackWhatsApp } from './WhatsAppButton';
export { WHATSAPP_TEXT, WHATSAPP_NAME, WHATSAPP_TOOLTIP, WhatsAppGlyph, whatsappChatUrl } from './whatsapp';
export { useFrameSession, useFrameLogout, frameSessionOf, displayNameOf, SIGNED_OUT } from './useFrameSession';
export { HEADER_LINKS, MENU_LINKS, THERAPY_TYPES, CLIENT_LINKS, isCurrent } from './links';
