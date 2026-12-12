// The tag vocabulary, as koott-b 3.13 answers GET /tags. Home (story 3.15)
// reads the Expertise rows on the server for the filter sheet's Expertise pane.

const row = (value, label, sortOrder, extra = {}) => ({ value, label, sortOrder, isActive: true, ...extra });

/** The Expertise rows (3.13's seed, in its order); `conditions` trimmed to what the six use. */
const EXPERTISE = [
  ['anxiety-disorders', 'Anxiety disorders', ['anxiety']],
  ['depressive-disorders', 'Depressive disorders', ['depression']],
  ['relationship-skills', 'Relationship skills', ['relationships']],
  ['stress-management', 'Stress management', ['stress-burnout']],
  ['addiction', 'Addiction', ['addiction']],
  ['anger-management', 'Anger management', ['anger']],
  ['grief-and-loss', 'Grief & loss', ['grief']],
  ['loneliness', 'Loneliness', ['loneliness']],
  ['overthinking', 'Overthinking', ['overthinking']],
  ['sleep-disorders', 'Sleep disorders', ['sleep']],
  ['bipolar-disorder', 'Bipolar disorder', ['bipolar']],
  ['ocd', 'OCD', ['ocd']],
  ['sexual-dysfunctions', 'Sexual Dysfunctions', ['sexual-health']],
  ['trauma', 'Trauma', ['trauma']],
].map(([v, l, conditions], i) => row(v, l, (i + 1) * 10, { conditions }));

/** GET /tags → data (koott-b answers message 'Tag options'). */
export const tagOptions = () => ({
  tags: {
    condition: [row('anxiety', 'Anxiety', 10), row('depression', 'Depression', 20)],
    language: [row('malayalam', 'Malayalam', 10), row('english', 'English', 20)],
    method: [row('cbt', 'CBT', 10), row('act', 'ACT', 20)],
    type: [],
    mode: [row('online', 'Online', 10)],
    expertise: EXPERTISE,
  },
  ready: true,
});
