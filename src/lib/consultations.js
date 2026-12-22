/**
 * A psychiatrist's two single consultations on the old therapist page
 * (/online-child-psychologist/<slug>, story 5.7).
 *
 * The page names them itself, but what is sold is the therapist's own package row:
 * its id is what koott-b prices, times and saves the session by, so a made-up id
 * can't be paid for. koott-b's public list has switched-off rows too; those are
 * never sold.
 *
 * The page keeps only which consultation was chosen (`{ consultation: type }`) and
 * asks here for the rest, so the price and the id always come from the packages read
 * last.
 */

const CONSULTATIONS = {
  psychiatry_15: {
    name: 'Individual Session (15 min)',
    description: 'One 15-minute psychiatrist session',
    recordPrice: 'psychiatrist_15min_price',
    unsoldType: 'individual_15',
  },
  psychiatry_30: {
    name: 'Individual Session (30 min)',
    description: 'One 30-minute psychiatrist session',
    recordPrice: 'psychiatrist_30min_price',
    unsoldType: 'individual_30',
  },
};

/**
 * Which consultation a choice is, or null: the page's own `{ consultation }`, a
 * package row, or one saved in the browser before this page sold packages
 * (`individual-15` / `individual_15`). Never by its price or a package id.
 */
export function consultationTypeOf(choice) {
  if (!choice) return null;
  const said = [choice.consultation, choice.package_type, choice.id];
  return Object.keys(CONSULTATIONS).find((type) => {
    const { unsoldType } = CONSULTATIONS[type];
    return said.includes(type) || said.includes(unsoldType) || said.includes(unsoldType.replace('_', '-'));
  }) || null;
}

/** The therapist's own package that sells this consultation now, or null when it can't be sold. */
export function consultationPackage(packages, type) {
  return (packages || []).find((p) => p && p.id && p.package_type === type
    && p.is_active !== false && Number(p.price) > 0) || null;
}

/**
 * A consultation as the page shows and books it: its package under the page's own
 * name, or, with no package to sell, the price on the therapist's record and no id.
 */
export function consultationChoice(therapist, packages, type) {
  const { name, description, recordPrice, unsoldType } = CONSULTATIONS[type];
  const own = consultationPackage(packages, type);
  if (own) return { ...own, name, description };
  return {
    id: null,
    name,
    description,
    session_count: 1,
    price: therapist?.[recordPrice] || therapist?.price,
    package_type: unsoldType, // not a package's type, so the calendar keeps its hourly times
  };
}
