/**
 * The laptop hero's quick picks (D10.3; Figma 10762:5821 "Quick searches" in
 * 10759:5602): Figma's chip words turned into what the search overlay would
 * apply for the same pick (composites/TherapistSearch), so a chip is a shortcut
 * to the overlay's own result.
 *
 *   quickPicks(['Anxiety', 'Couple Therapist'], { concerns, experts })
 *   → [{ label: 'Anxiety', pick: { applied: { expertise: ['anxiety'] }, query: '' } }, …]
 *
 * An expert's own name wins ("Couple Therapist" is the role page's pick); any
 * other word is the concern it finds (searchSuggest concernForWord). A word that
 * finds neither is left out, so no chip leads nowhere.
 */

import { concernForWord, norm } from '@/components/composites/TherapistSearch/searchSuggest';

export function quickPicks(words, { concerns = [], experts = [] } = {}) {
  return (words || []).map((word) => {
    const w = norm(word);
    const expert = (experts || []).find((e) => (e.names || [e.label]).some((n) => norm(n) === w));
    if (expert) return { label: word, pick: expert.pick };
    const concern = concernForWord(word, concerns);
    if (concern) return { label: word, pick: { applied: { expertise: [concern.value] }, query: '' } };
    return null;
  }).filter(Boolean);
}
