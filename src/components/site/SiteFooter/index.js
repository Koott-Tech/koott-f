// The footer's client-safe parts (story 2.2): the pure view, the content
// mapping and 2.1's links. The server footer, which reads the editor's content,
// is imported from './SiteFooter/SiteFooter' by server code only (PageShell).
export { SiteFooterView, default } from './SiteFooterView';
export { footerContent, footerHref, footerLabel, DEFAULT_CONTENT, SOCIAL_ICONS, SUPPORT_PATHS } from './footerContent';
export * from './footerLinks';
