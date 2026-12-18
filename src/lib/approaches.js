/**
 * The Treatment Approaches pages' rules (D6.4b): which therapists an approach
 * page lists, its listing link, and its section list on the service template
 * (lib/services templateSectionsOf). data/approaches holds the words.
 *
 * Matching (approachMatches), on a public therapist row: its Approaches
 * (`therapy_methods`, the values the listing's Approaches pane filters on,
 * koott-b 0020 kind 'method') hold one of the page's `methods`, or a method's
 * words match its `text` (a value outside the vocabulary). Nobody matching is
 * the usual case until therapists fill in their Approaches (0020 left them
 * empty): the page then shows the first therapists of the whole listing and
 * says so (lib/services therapistsSection), never an empty grid.
 */

import { listingHref, LISTING_PATH } from '@/lib/filters/listingUrl';
import { SITE_PAGES } from '@/components/site/sitePages';
import { helpsOf } from '@/lib/experts';
import { orderedRowsOf, templateSectionsOf, therapistsSection, SERVICE_THERAPIST_COUNT } from '@/lib/services';
import { SERVICE_FAQ } from '@/data/services';
import { APPROACH_FAQ, APPROACHES_COPY as C } from '@/data/approaches';

export const APPROACHES_PATH = '/treatment-approaches';

const list = (v) => (Array.isArray(v) ? v : []);
const norm = (v) => String(v ?? '').trim().toLowerCase();

/** True when a public therapist row uses the approach `approach` (data/approaches). */
export function approachMatches(row, approach) {
  if (!row || !approach) return false;
  const wanted = new Set(list(approach.methods).map(norm));
  return list(row.therapy_methods).filter((m) => typeof m === 'string')
    .some((m) => wanted.has(norm(m)) || (approach.text ? approach.text.test(m) : false));
}

/** The listing with the approach's methods ticked in its Approaches pane. */
export function approachListingHref(approach) {
  const methods = list(approach?.methods);
  return methods.length ? listingHref({ approach: methods }) : LISTING_PATH;
}

export const approachPath = (approach) => SITE_PAGES[approach.id]?.href || `${APPROACHES_PATH}/${approach.slug}`;

/** Home › the approach (neither the footer nor Figma has an approaches hub to link between). */
export const approachBreadcrumb = (approach) => [{ label: C.home, href: '/' }, { label: approach.label }];

/** An approach page on the service template. `listing` is lib/listingTherapists' read (null: the read failed). */
export function approachPageOf(approach, { listing = null, count = SERVICE_THERAPIST_COUNT } = {}) {
  if (!approach) return { sections: [] };
  const all = listing ? orderedRowsOf(listing) : null;
  const rows = listing ? orderedRowsOf(listing, (r) => approachMatches(r, approach)) : null;
  return {
    sections: templateSectionsOf({
      breadcrumb: approachBreadcrumb(approach),
      h1: approach.h1,
      lead: approach.lead,
      // Book a Session: the listing filtered by the approach only when someone uses it (else it would be empty).
      bookHref: rows?.length ? approachListingHref(approach) : LISTING_PATH,
      label: approach.name,
      what: approach.what,
      tiles: approach.tiles,
      whoLead: approach.whoLead,
      who: approach.who,
      helps: helpsOf(approach),
      therapists: therapistsSection({
        rows, all, subtitle: C.therapistsSubtitle(approach.name), moreHref: approachListingHref(approach), count,
      }),
      firstStep: C.firstStep,
      faq: [...list(approach.faq), ...APPROACH_FAQ, ...SERVICE_FAQ],
      ctaText: C.ctaText,
    }),
  };
}
