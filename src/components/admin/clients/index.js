// The client drawer and its links (admin redesign S3.2). See ClientLink.jsx
// for how a page mounts the drawer and opens it.
export { default as ClientDrawer } from './ClientDrawer';
export { ClientLink, ClientDrawerProvider, useClientDrawer, CLIENT_DRAWER_KEY } from './ClientLink';
export { default as useClientSummary, loadClientSummary, clearClientSummaryCache } from './useClientSummary';
export { clientHref, clientsPath, bookingHref } from './clientFormat';
