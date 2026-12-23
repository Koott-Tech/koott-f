/**
 * About's copy (story 6.1, requirement 3 as re-scoped): the v3 Figma copy
 * (data/aboutV3.js) with the published `site_about` fields that have a v3 block
 * laid over it, field by field.
 *
 *   aboutFromStored(stored)   stored: the "Pages → About" object, or null
 *
 * The map (editor field → v3 block):
 *   mission.title             → the hero's visible mission line (never the h1)
 *   trust.stats[]             → the big stats (value → numeral, caption → label)
 *   advisors.title            → the advisory board's heading
 *   advisors.role             → each advisor's role line, when changed
 *   advisors.people[]         → the advisor cards (name, photo, bio; an advisor
 *                               of the same name keeps v3's role, focus and chips)
 *   leadership.title / .lead  → "The people behind Koott" heading and line
 *   leadership.founder        → the founder card (name, role, photo)
 *   leadership.people[]       → the team rows (name, role, photo)
 * No v3 block (left out; listed in the story's Status, held): mission.photo,
 * story.*, trust.title, trust.lead, trust.primaryCta, trust.secondaryCta,
 * trust.photo, advisors.lead, leadership.founder.quote, closing.*.
 *
 * A field equal to the editor's built-in value (data/aboutContent.js) counts as
 * not set, so a page that was only seeded still shows v3. A photo is kept only
 * when lib/safeHref allows it (https: or a site path). A built-in photo saved with
 * its old Wix address counts as the built-in one (lib/sitePictures). The h1 is never read
 * from here: it is live's mission title (ABOUT_H1).
 *
 * Pure: the server page and the editor's preview share it.
 */

import ABOUT_DEFAULTS from '@/data/aboutContent';
import { ABOUT_V3 } from '@/data/aboutV3';
import { safeHref } from '@/lib/safeHref';
import { withOwnPictures } from '@/lib/sitePictures';

const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const photo = (v) => safeHref(v)?.href ?? null;

function same(a, b) {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (isObject(a)) {
    if (!isObject(b)) return false;
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].every((k) => same(a[k], b[k]));
  }
  return false;
}

/** The stored value at `path` when it differs from the editor's built-in one, else undefined. */
function changed(stored, path) {
  const read = (obj) => path.reduce((o, k) => (o == null ? undefined : o[k]), obj);
  const value = read(stored);
  if (value === undefined || value === null) return undefined;
  return same(value, read(ABOUT_DEFAULTS)) ? undefined : value;
}

function stats(v) {
  if (!Array.isArray(v)) return null;
  const items = v.filter(isObject).map((s) => ({ value: text(s.value), label: text(s.caption) })).filter((s) => s.value && s.label);
  return items.length ? items : null;
}

function advisors(people, role) {
  const byName = new Map(ABOUT_V3.advisors.people.map((p) => [p.name, p]));
  if (!Array.isArray(people)) {
    return role ? ABOUT_V3.advisors.people.map((p) => ({ ...p, role })) : ABOUT_V3.advisors.people;
  }
  const cards = people.filter(isObject).map((p) => {
    const name = text(p.name);
    if (!name) return null;
    const v3 = byName.get(name);
    return {
      name,
      role: role ?? v3?.role ?? null,
      focus: v3?.focus ?? null,
      chips: v3?.chips ?? [],
      photo: photo(p.photo),
      bio: text(p.bio),
    };
  }).filter(Boolean);
  return cards.length ? cards : ABOUT_V3.advisors.people;
}

function team(people) {
  if (!Array.isArray(people)) return null;
  const rows = people.filter(isObject)
    .map((p) => ({ name: text(p.name), role: text(p.role), photo: photo(p.photo) }))
    .filter((p) => p.name);
  return rows.length ? rows : null;
}

/**
 * @param {object|null} published  the published site_about, or the editor's form
 * @returns {typeof ABOUT_V3}
 */
export function aboutFromStored(published) {
  if (!isObject(published)) return ABOUT_V3;
  const stored = withOwnPictures(published);
  const v3 = ABOUT_V3;

  const mission = text(changed(stored, ['mission', 'title']));
  const storedStats = stats(changed(stored, ['trust', 'stats']));
  const advisorsTitle = text(changed(stored, ['advisors', 'title']));
  const advisorRole = text(changed(stored, ['advisors', 'role']));
  const advisorPeople = changed(stored, ['advisors', 'people']);
  const leadTitle = text(changed(stored, ['leadership', 'title']));
  const leadLine = text(changed(stored, ['leadership', 'lead']));
  const storedTeam = team(changed(stored, ['leadership', 'people']));
  const founder = isObject(stored.leadership?.founder) ? stored.leadership.founder : {};
  const founderName = text(changed(stored, ['leadership', 'founder', 'name']));
  const founderRole = text(changed(stored, ['leadership', 'founder', 'role']));
  const founderPhoto = changed(stored, ['leadership', 'founder', 'photo']) === undefined ? undefined : photo(founder.photo);

  return {
    ...v3,
    hero: { ...v3.hero, mission: mission ?? v3.hero.mission },
    stats: { ...v3.stats, items: storedStats ?? v3.stats.items },
    advisors: {
      ...v3.advisors,
      title: advisorsTitle ?? v3.advisors.title,
      people: advisors(advisorPeople, advisorRole),
    },
    leadership: {
      ...v3.leadership,
      title: leadTitle ?? v3.leadership.title,
      lead: leadLine ?? v3.leadership.lead,
      founder: {
        name: founderName ?? v3.leadership.founder.name,
        role: founderRole ?? v3.leadership.founder.role,
        photo: founderPhoto === undefined ? v3.leadership.founder.photo : founderPhoto,
      },
      people: storedTeam ?? v3.leadership.people,
    },
  };
}

/** The editor fields with no v3 block (for the Status and the editor's note). */
export const ABOUT_FIELDS_WITHOUT_BLOCK = [
  'mission.photo', 'story.title', 'story.paragraphs', 'trust.title', 'trust.lead', 'trust.primaryCta',
  'trust.secondaryCta', 'trust.photo', 'advisors.lead', 'leadership.founder.quote', 'closing.title', 'closing.cta',
];

export default aboutFromStored;
