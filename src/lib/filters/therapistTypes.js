/**
 * The therapist type (31 Dec design, D1/D2/D8): one choice at a time, the eight role
 * pages (data/experts EXPERT_ROLES) with the role pages' own rule for who belongs
 * (lib/experts expertMatches). The selection key and URL parameter is `type`, its
 * value the role page's slug (?type=clinical-psychologist).
 *
 * The older `?qualification=role-…` links keep working: one role alone is that type.
 */

import { EXPERT_ROLES } from '@/data/experts';
import { expertMatches } from '@/lib/experts';
import { TYPE_LOOK } from './filterLook';

export const TYPE = 'type';

const ROLE_BY_SLUG = new Map(EXPERT_ROLES.map((r) => [r.slug, r]));

/** A card (lib/therapistCards toListCard) as the role pages' rule reads a therapist row. */
const rowOf = (card) => ({
  qualifications: card?.qualifications,
  specialist_category: card?.specialist,
  area_of_expertise: card?.rawTags,
  expertise: card?.expertise,
});

/** True when the card is one of this type's therapists. */
export const isOfType = (card, slug) => expertMatches(rowOf(card), ROLE_BY_SLUG.get(String(slug)));

/** True when the card is of any of these types (an unknown type matches nobody). */
export const matchesType = (card, types) => (types || []).some((t) => isOfType(card, t));

/** The types, in Figma's order; one with no therapist is `hidden` (all show before the cards are in). */
export function typeOptions(cards) {
  return TYPE_LOOK.filter((t) => ROLE_BY_SLUG.has(t.value)).map((t) => {
    const role = ROLE_BY_SLUG.get(t.value);
    const hidden = Boolean(cards?.length) && !cards.some((c) => isOfType(c, t.value));
    return { ...t, label: role.singular, words: [role.plural, role.label], ...(hidden ? { hidden } : {}) };
  });
}

/** 'role-psychiatrist' (the older Expertise filter) → 'psychiatrists', or null. */
export function typeOfQualification(value) {
  return EXPERT_ROLES.find((r) => r.listing?.qualification && r.listing.qualification === value)?.slug || null;
}
