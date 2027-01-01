import { buildFilterPanes } from '@/components/composites/TherapistFilters/filterConfig';

/* Example therapists and vocabularies for the kit's filter demos, in the shape the
   filters read (lib/therapistCards toListCard; /tags rows). Not real people. */

const row = (value, label, conditions = []) => ({ value, label, conditions, isActive: true });

export const KIT_VOCAB = {
  condition: [row('anxiety', 'Anxiety'), row('depression', 'Depression'), row('ocd', 'OCD'), row('adhd', 'ADHD'), row('sleep', 'Sleep')],
  expertise: [
    row('anxiety-disorders', 'Anxiety disorders', ['anxiety']),
    row('relationship-skills', 'Relationship skills', ['relationships', 'couples']),
    row('stress-management', 'Stress management', ['stress']),
    row('anger-management', 'Anger management', ['anger']),
    row('grief-and-loss', 'Grief & loss', ['grief']),
    row('loneliness', 'Loneliness', ['loneliness']),
    row('sleep-disorders', 'Sleep disorders', ['sleep']),
  ],
  method: [row('cbt', 'CBT'), row('act', 'ACT'), row('mindfulness', 'Mindfulness')],
};

const person = (id, over) => ({
  id, rawTags: [], expertise: [], methods: ['cbt'], modes: ['online'], languages: ['Malayalam', 'English'], price: 1300, specialist: null, childTeen: false,
  qualifications: { roles: [], degrees: [] }, availability: { today: true, tomorrow: true, thisWeek: true }, ...over,
});
export const KIT_PEOPLE = [
  person('1', { rawTags: ['anxiety', 'ocd'], expertise: ['stress-management', 'relationship-skills', 'loneliness'], qualifications: { roles: ['Consultant Psychologist'], degrees: [] }, price: 749 }),
  person('2', { rawTags: ['depression', 'sleep'], expertise: ['sleep-disorders', 'grief-and-loss'], languages: ['Malayalam', 'Tamil'], methods: ['act', 'mindfulness'], qualifications: { roles: ['Clinical Psychologist'], degrees: [] }, price: 1499 }),
  person('3', { rawTags: ['adhd'], expertise: ['anger-management'], languages: ['English', 'Hindi', 'Kannada'], modes: ['online', 'in_person'], qualifications: { roles: ['Psychiatrist'], degrees: ['MD'] }, price: 2299, availability: { today: false, tomorrow: true, thisWeek: true } }),
];
export const KIT_PANES = buildFilterPanes(KIT_PEOPLE, KIT_VOCAB);
