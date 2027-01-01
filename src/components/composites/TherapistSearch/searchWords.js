/**
 * Every word list the therapist search uses (1 Jan 2027 design, section C), in one
 * file so Koott's staff and clinicians can read and change them. Only words live
 * here; the matching is in searchMatching.js. The words for someone at risk are not
 * here: they stay in searchSuggest.js (CRISIS) and change only with clinical sign-off.
 *
 * A word here only ever leads to something Koott has: a topic shows when one of its
 * `finds` is a filter that at least one therapist matches.
 */

const icon = (name) => `/design/koott/icon-${name}.svg`;
export const TIME_ICON = '/design/koott/glass-time.svg';
export const LANGUAGE_ICON = icon('language');

/**
 * What people search for, in the order they are offered when two fit equally well.
 *   name     the suggestion's name          line   the small line under it (Figma's; '' says
 *            "Therapists who help with …")
 *   words    other ways people say it: everyday words, Malayalam in English letters
 *   ml       the same in Malayalam script
 *   finds    the filter it opens: the first one that exists ([filter, value])
 *   first    words that mean this topic before any other that lists them
 *   lineFor  a different line when that word was typed
 *   type     the therapist type to offer with it
 */
export const TOPICS = [
  {
    id: 'anxiety', name: 'Anxiety', line: 'Worry that won’t switch off', icon: icon('anxiety'),
    words: ['anxious', 'worry', 'worried', 'worrying', 'nervous', 'fear', 'scared', 'tension', 'uneasy', 'pedi', 'aashanka'],
    ml: ['ഉത്കണ്ഠ', 'ആശങ്ക', 'പേടി', 'ഭയം', 'ടെൻഷൻ'],
    finds: [['condition', 'anxiety'], ['expertise', 'anxiety-disorders']],
  },
  {
    id: 'stress', name: 'Stress', line: '', icon: icon('stress'),
    words: ['tension', 'stressed', 'stressful', 'pressure', 'overwhelmed', 'sammardham'],
    first: ['tension'],
    lineFor: { tension: 'Many people call this tension', ടെൻഷൻ: 'Many people call this tension' },
    ml: ['ടെൻഷൻ', 'സമ്മർദ്ദം', 'സമ്മർദം', 'പിരിമുറുക്കം'],
    finds: [['expertise', 'stress-management']],
  },
  {
    id: 'anger', name: 'Anger', line: 'Snapping, or holding it in', icon: icon('anger'),
    words: ['angry', 'temper', 'rage', 'shouting', 'irritated', 'irritable', 'deshyam'],
    ml: ['ദേഷ്യം', 'കോപം'],
    finds: [['expertise', 'anger-management']],
  },
  {
    id: 'addiction', name: 'Addiction', line: 'Wanting to cut down or stop', icon: icon('addiction'),
    words: ['alcohol', 'drinking', 'drugs', 'smoking', 'gambling', 'de addiction', 'addicted'],
    ml: ['മദ്യപാനം', 'ലഹരി', 'ആസക്തി'],
    finds: [['condition', 'addiction'], ['expertise', 'addiction']],
  },
  {
    id: 'sleep', name: 'Sleep', line: 'Trouble falling or staying asleep', icon: icon('sleep'),
    words: ['can’t sleep', 'cannot sleep', 'not sleeping', 'insomnia', 'sleepless', 'awake', 'nightmares', 'at night', 'urakkam'],
    ml: ['ഉറക്കം', 'ഉറക്കമില്ല', 'ഉറക്കക്കുറവ്', 'ഉറങ്ങാൻ'],
    finds: [['condition', 'sleep'], ['expertise', 'sleep-disorders']],
  },
  {
    id: 'low-mood', name: 'Low mood', line: '', icon: icon('low-mood'),
    words: ['depression', 'depressed', 'depressive', 'sad', 'sadness', 'feeling low', 'feeling down', 'crying', 'hopeless', 'empty', 'sankadam', 'vishadam'],
    ml: ['വിഷാദം', 'സങ്കടം', 'വിഷമം'],
    finds: [['condition', 'depression'], ['expertise', 'depressive-disorders']],
  },
  {
    id: 'relationship', name: 'Relationship problems', line: 'Arguments, distance or trust', icon: icon('couple'),
    words: ['relationship', 'relationships', 'fight', 'fighting', 'fights', 'argue', 'argument', 'arguments', 'arguing', 'husband', 'wife', 'partner', 'boyfriend', 'girlfriend', 'marriage', 'married', 'divorce', 'cheating', 'trust issues', 'bandham'],
    ml: ['ബന്ധം', 'ദാമ്പത്യം', 'ഭർത്താവ്', 'ഭാര്യ', 'വിവാഹം', 'വഴക്ക്'],
    finds: [['expertise', 'relationship-skills'], ['condition', 'relationships']],
    type: 'couple-therapist',
  },
  {
    id: 'money', name: 'Money worries', line: 'Stress about bills, loans or work', icon: icon('cost'),
    words: ['money', 'loan', 'loans', 'debt', 'bills', 'emi', 'salary', 'financial'],
    ml: ['പണം', 'കടം', 'സാമ്പത്തികം'],
    finds: [['expertise', 'stress-management']],
  },
  {
    id: 'work', name: 'Work pressure', line: 'Deadlines, targets, long hours', icon: icon('work'),
    words: ['work stress', 'work', 'job', 'office', 'boss', 'deadline', 'deadlines', 'burnout', 'burnt out', 'tension', 'career', 'joli'],
    ml: ['ജോലി', 'ടെൻഷൻ'],
    finds: [['expertise', 'work-related-concerns'], ['expertise', 'stress-management']],
  },
  {
    id: 'overthinking', name: 'Overthinking', line: 'A mind that won’t slow down at night', icon: icon('overthinking'),
    words: ['overthink', 'racing thoughts', 'negative thoughts', 'thinking too much', 'can’t stop thinking'],
    ml: ['ചിന്ത', 'അമിതചിന്ത', 'ഉറക്കം'],
    finds: [['expertise', 'overthinking'], ['condition', 'overthinking'], ['expertise', 'anxiety-disorders'], ['condition', 'anxiety']],
  },
  {
    id: 'social-anxiety', name: 'Social anxiety', line: 'Afraid of being judged', icon: icon('social-anxiety'),
    words: ['shy', 'shyness', 'stage fear', 'public speaking', 'meeting people'],
    ml: [],
    finds: [['condition', 'social-anxiety'], ['expertise', 'anxiety-disorders'], ['condition', 'anxiety']],
  },
  {
    id: 'health-anxiety', name: 'Health anxiety', line: 'Always worried about being ill', icon: icon('health-anxiety'),
    words: ['about health', 'hypochondria', 'fear of illness', 'worried about my health'],
    ml: [],
    finds: [['condition', 'health-anxiety'], ['expertise', 'anxiety-disorders'], ['condition', 'anxiety']],
  },
  {
    id: 'panic', name: 'Panic attacks', line: '', icon: icon('panic'),
    words: ['panic', 'heart racing', 'can’t breathe'],
    ml: ['പാനിക്'],
    finds: [['condition', 'panic-attacks'], ['expertise', 'anxiety-disorders']],
  },
  {
    id: 'loneliness', name: 'Loneliness', line: '', icon: icon('loneliness'),
    words: ['lonely', 'alone', 'no friends', 'isolated'],
    ml: ['ഏകാന്തത', 'ഒറ്റപ്പെടൽ', 'ഒറ്റയ്ക്ക്'],
    finds: [['expertise', 'loneliness']],
  },
  {
    id: 'breakup', name: 'Breakup', line: '', icon: icon('breakup'),
    words: ['break up', 'heartbreak', 'heartbroken', 'my ex', 'separation', 'love failure'],
    ml: [],
    finds: [['expertise', 'relationship-skills'], ['condition', 'relationships']],
  },
  {
    id: 'grief', name: 'Grief and loss', line: '', icon: icon('grief'),
    words: ['grief', 'grieving', 'loss', 'passed away', 'bereavement', 'mourning'],
    ml: ['വേർപാട്', 'ദുഃഖം'],
    finds: [['expertise', 'grief-and-loss']],
  },
  {
    id: 'self-confidence', name: 'Self-confidence', line: '', icon: icon('self-confidence'),
    words: ['confidence', 'self esteem', 'self worth', 'insecure', 'self doubt'],
    ml: ['ആത്മവിശ്വാസം'],
    finds: [['expertise', 'self-improvement']],
  },
  {
    id: 'parenting', name: 'Parenting help', line: '', icon: icon('parenting'),
    words: ['parenting', 'parent', 'my son', 'my daughter', 'my kids', 'my child'],
    ml: ['മക്കൾ', 'കുട്ടികൾ'],
    finds: [['expertise', 'parenting-concerns']],
  },
  {
    id: 'child-teen', name: 'Child & teen', line: '', icon: icon('child-and-teen'),
    words: ['child', 'children', 'kids', 'teen', 'teenager', 'adolescent'],
    ml: ['കുട്ടി', 'കുട്ടികൾ'],
    finds: [['expertise', 'child-teen']],
  },
  {
    id: 'exams', name: 'Exam stress', line: '', icon: icon('focus'),
    words: ['exam', 'exams', 'before exams', 'studies', 'studying', 'college', 'school', 'marks'],
    ml: ['പരീക്ഷ', 'പഠനം'],
    finds: [['expertise', 'academic-concerns'], ['condition', 'exam-stress']],
  },
  {
    id: 'abroad', name: 'Living abroad', line: '', icon: icon('abroad'),
    words: ['abroad', 'homesick', 'moving country', 'nri', 'away from home', 'pravasi'],
    ml: ['പ്രവാസി', 'വിദേശം'],
    finds: [['expertise', 'life-transitions']],
  },
  {
    id: 'life-changes', name: 'Life changes', line: '', icon: icon('life-changes'),
    words: ['life transitions', 'big change', 'moving', 'retirement', 'new city'],
    ml: [],
    finds: [['expertise', 'life-transitions']],
  },
  {
    id: 'adhd', name: 'ADHD', line: '', icon: icon('focus'),
    words: ['focus', 'can’t focus', 'concentration', 'attention', 'distracted'],
    ml: [],
    finds: [['condition', 'adhd'], ['expertise', 'adult-adhd']],
  },
  {
    id: 'ocd', name: 'OCD', line: '', icon: icon('ocd'),
    words: ['obsessive', 'compulsive', 'intrusive thoughts', 'checking again'],
    ml: [],
    finds: [['condition', 'ocd'], ['expertise', 'ocd']],
  },
  {
    id: 'trauma', name: 'Trauma', line: '', icon: icon('trauma'),
    words: ['ptsd', 'abuse', 'abused', 'accident', 'flashbacks'],
    ml: ['ആഘാതം'],
    finds: [['condition', 'trauma'], ['expertise', 'trauma']],
  },
];

/** Typed after a topic's own name begins: more of what someone might mean (Figma C6). */
export const ENDINGS = {
  anxiety: ['at night', 'at work', 'before exams', 'with my partner', 'about health'],
};

/** A therapist type: Figma's line under it, and other ways people ask for one. */
export const TYPE_WORDS = {
  'consultant-psychologist': { line: '', words: ['psychologist', 'counsellor', 'counselor'] },
  'clinical-psychologist': { line: 'Assessment, diagnosis and treatment', words: ['diagnosis', 'assessment'] },
  psychiatrists: { line: '', words: ['medicine', 'medication', 'tablets', 'doctor'] },
  'couple-therapist': { line: '', words: ['marriage counsellor', 'marriage counselling', 'couples therapy', 'couple counselling'] },
  'sex-and-intimacy-specialist': { line: '', words: ['sex', 'sexual', 'intimacy'] },
  'child-psychologists': { line: '', words: ['child', 'children', 'teen'] },
  'parenting-specialists': { line: '', words: [] },
  'geriatric-specialist': { line: '', words: ['elderly', 'old age', 'grandmother', 'grandfather'] },
};

/** "Try searching for": three rows that drift (Figma C2). One that leads nowhere is left out. */
export const TRY_ROWS = [
  [
    { label: 'Anxiety', topic: 'anxiety' },
    { label: 'Can’t sleep', topic: 'sleep' },
    { label: 'Couple therapist', type: 'couple-therapist' },
    { label: 'Speaks Tamil', filter: ['language', 'Tamil'] },
    { label: 'Under ₹1,500', filter: ['price', 'under-1500'] },
    { label: 'Work stress', topic: 'work' },
    { label: 'Panic attacks', topic: 'panic' },
  ],
  [
    { label: 'Free today', filter: ['availability', 'today'] },
    { label: 'Low mood', topic: 'low-mood' },
    { label: 'Child psychologist', type: 'child-psychologists' },
    { label: 'Overthinking', topic: 'overthinking' },
    { label: 'Breakup', topic: 'breakup' },
    { label: 'Self-confidence', topic: 'self-confidence' },
  ],
  [
    { label: 'Psychiatrist', type: 'psychiatrists' },
    { label: 'Parenting help', topic: 'parenting' },
    { label: 'Loneliness', topic: 'loneliness' },
    { label: 'Living abroad', topic: 'abroad' },
    { label: 'Anger', topic: 'anger' },
    { label: 'Grief and loss', topic: 'grief' },
  ],
];

/** Offered when nothing was found (Figma C17). */
export const NOTHING_TOPICS = ['anxiety', 'stress', 'sleep'];

/** The field's hint: "Try" and one of these, turning (Figma "Rolling hint"). */
export const TRY_LEAD = 'Try';
export const TRY_HINTS = ['“anxiety”', '“can’t sleep”', '“couple therapist”', '“speaks Tamil”'];

/**
 * Parts of a sentence that are a filter: "free today, speaks tamil" (Figma C12).
 * `words` count wherever they are typed; `alone` only when nothing else is asked.
 */
export const FILTER_WORDS = [
  { filter: ['availability', 'today'], label: 'Free today', icon: TIME_ICON, words: ['free today', 'available today', 'today itself'], alone: ['today', 'now'] },
  { filter: ['availability', 'tomorrow'], label: 'Free tomorrow', icon: TIME_ICON, words: ['free tomorrow', 'available tomorrow'], alone: ['tomorrow'] },
  { filter: ['availability', 'thisWeek'], label: 'Free this week', icon: TIME_ICON, words: ['free this week', 'available this week'], alone: ['this week'] },
  { filter: ['mode', 'in_person'], label: 'In person', icon: icon('location'), words: ['in person', 'face to face'], alone: ['offline'] },
  { filter: ['mode', 'online'], label: 'Video call', icon: icon('online'), words: ['video call'], alone: ['online', 'video'] },
];

/** Before a language ("speaks Tamil") and before a price ("under ₹1,500"). */
export const LANGUAGE_LEADS = ['who speaks', 'who speak', 'speaks', 'speaking', 'speak', 'in'];
export const PRICE_LEADS = ['under', 'below', 'less than', 'within', 'up to', 'upto', 'max'];

/** Words that carry no meaning of their own in a search. */
export const FILLERS = [
  'a', 'an', 'and', 'any', 'anyone', 'who', 'is', 'the', 'for', 'with', 'i', 'need', 'want', 'looking', 'find', 'me', 'someone', 'somebody',
  'therapist', 'therapists', 'please', 'to', 'can', 'of', 'am', 'my', 'are',
];

/** The number to call in danger, by the country of the phone's time zone; anywhere else 112. */
export const EMERGENCY_DEFAULT = '112';
export const EMERGENCY_NUMBERS = {
  IN: '112', AE: '999', QA: '999', BH: '999', OM: '9999', GB: '999', MY: '999', SG: '995', US: '911', CA: '911', AU: '000', NZ: '111',
};
