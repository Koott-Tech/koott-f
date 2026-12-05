/**
 * What each "Can help you with" chip on a therapist profile opens: /conditions/<slug>.
 *
 * Therapists write area_of_expertise as free text ("Anxiety, stress and overthinking",
 * "OCD (Obsessive-Compulsive Disorder)", "bipolar-disorder" …), a few hundred spellings
 * of a few dozen concerns. concernSlugFor() folds any of them onto one of the concerns
 * below by the term it leads with, so a chip always has a page to go to. The copy is
 * general, plain-language psychoeducation, not a diagnosis, and every page ends on
 * "Find a therapist for …".
 *
 * Covered: every value in koott-b/data/koott-therapists.json and
 * koott-b/scripts/seedDemoTherapists.js (see __tests__/concernDetails.test.js).
 */

const C = (slug, title, match, what, signs, helps) => ({ slug, title, match, what, signs, helps });

export const CONCERNS = [
  C('anxiety', 'Anxiety', /anxi|panic|worr|nervous|phobi/i,
    'Anxiety is the body’s alarm going off when there is no fire, or staying on long after the fire is out. Some worry is part of life; it becomes a concern when it is hard to switch off and starts to shape what you do and avoid.',
    ['Worry that feels hard to control, often about many things at once', 'A racing heart, tight chest, shaky hands or an upset stomach', 'Restlessness, trouble settling or sleeping', 'Avoiding places, people or tasks because of the dread they bring', 'Sudden waves of intense fear (panic) that seem to come from nowhere'],
    ['Learn what keeps the worry loop going and how to step out of it', 'Practise calming the body with breathing and grounding skills you can use anywhere', 'Face avoided situations gradually, at a pace that feels manageable', 'CBT and related approaches have strong evidence for anxiety and panic']),
  C('depression', 'Depression and low mood', /depress|low mood|sadness|loss of interest|mood (dis|diff|con|rel)|^mood/i,
    'Depression is more than a bad week. It is a lasting low mood or loss of interest that drains energy and colours how you see yourself, other people and the future.',
    ['Feeling sad, empty or flat most days for two weeks or more', 'Losing interest in things you used to enjoy', 'Sleeping or eating much more or less than usual', 'Tiredness, slowed thinking, trouble concentrating', 'Harsh self-criticism, guilt or a sense that nothing will change'],
    ['A steady, non-judging space to put words to what you feel', 'Small, planned steps that rebuild energy and routine', 'Noticing and loosening the thoughts that keep mood low', 'Working alongside a psychiatrist when medication may help']),
  C('stress-burnout', 'Stress and burnout', /stress|burn ?out|work|pressure|time management|procrastinat/i,
    'Stress is the strain of demands that feel bigger than your resources. When it stays high for months, especially at work or in studies, it can turn into burnout: exhaustion, distance and a sense that effort no longer counts.',
    ['Feeling drained even after rest', 'Irritability, cynicism or numbness about work or study', 'Headaches, poor sleep, getting ill more often', 'Putting things off, then racing to catch up', 'Finding it hard to switch off in the evening'],
    ['Map where the pressure comes from and what is in your control', 'Set boundaries and say no without guilt', 'Build recovery into the week, not just the holidays', 'Plan and prioritise in ways that fit how you actually work']),
  C('overthinking', 'Overthinking and perfectionism', /overthink|perfection|repetitive thought|fear of mistakes|unhelpful thought|cognitive restructuring/i,
    'Overthinking is going round the same thoughts without reaching a decision or relief. It often travels with perfectionism, the sense that anything short of flawless is failure.',
    ['Replaying conversations or decisions for hours', 'Struggling to decide, then second-guessing the choice', 'High standards that leave you anxious rather than proud', 'Trouble falling asleep because the mind will not quieten'],
    ['Notice the loop early and choose to step out of it', 'Test the rules perfectionism sets and loosen the ones that hurt', 'Practise "good enough" in safe, small ways', 'Use mindfulness to let thoughts pass without chasing them']),
  C('ocd', 'OCD (obsessive-compulsive disorder)', /\bocd\b|obsessive|compulsive/i,
    'OCD involves unwanted, distressing thoughts, images or urges (obsessions) and things a person feels driven to do to ease the distress (compulsions), such as checking, cleaning, counting or seeking reassurance.',
    ['Intrusive thoughts that feel alarming or "not like you"', 'Repeating actions until they feel "just right"', 'Spending an hour or more a day on rituals', 'Avoiding triggers, or asking others again and again for reassurance'],
    ['Exposure and response prevention (ERP), the best-studied therapy for OCD', 'Understanding why reassurance and rituals keep the cycle going', 'Building tolerance for uncertainty, step by step', 'Coordinating with a psychiatrist where medication is useful']),
  C('adhd', 'ADHD', /adhd|\badd\b|attention|concentration|executive|neurodiver|neurodevelop/i,
    'ADHD (attention-deficit/hyperactivity disorder) is a difference in how the brain manages attention, activity and impulses. It starts in childhood and often continues into adult life, sometimes noticed only then.',
    ['Losing focus, drifting off or forgetting tasks', 'Starting many things and finishing few', 'Restlessness, fidgeting, talking over others', 'Acting before thinking, then regretting it', 'Struggling with time, deadlines and organisation'],
    ['A clear assessment and an explanation that makes sense of your experience', 'Practical systems for planning, reminders and routines', 'Managing the frustration and self-doubt that years of struggling can leave', 'Guidance for parents and teachers when it is a child']),
  C('autism', 'Autism-related concerns', /autis|\basd\b/i,
    'Autism is a lifelong difference in how a person communicates, relates to others and experiences the world, including senses such as sound, light and touch. Each autistic person is different.',
    ['Finding social cues or small talk tiring or confusing', 'Strong preference for routine; distress when plans change', 'Being very sensitive, or under-sensitive, to sensory input', 'Deep, focused interests'],
    ['Assessment and a clear, respectful explanation', 'Skills for communication, emotions and change that fit the person', 'Support and guidance for parents and families', 'Help with anxiety or low mood that often comes alongside']),
  C('learning-academic', 'Learning and academic difficulties', /learning|dyslexi|academic|study|school|remedial/i,
    'Some children and young people struggle with reading, writing, maths or exams despite real effort. The cause may be a specific learning difficulty, attention problems, anxiety, or the pressure itself.',
    ['Reading, spelling or maths well behind classmates', 'Taking much longer than others to finish work', 'Exam panic or avoiding school', 'Falling confidence: "I am just not clever"'],
    ['Psychological and educational assessment to find the cause', 'Remedial strategies matched to how the child learns', 'Study skills, planning and exam-stress management', 'Working with parents and school on support']),
  C('child-adolescent', 'Child and adolescent concerns', /child|adolescen|teen|behaviou?r(al)? (concern|diff|man)|behaviou?ral and emotional/i,
    'Children and teenagers show distress differently from adults, often through behaviour, school problems, sleep or physical complaints rather than words.',
    ['Frequent tantrums, defiance or aggression', 'Withdrawal, tearfulness or sudden changes in friends', 'School refusal or falling grades', 'Screen or phone use that crowds out everything else', 'Big reactions to changes at home'],
    ['Age-appropriate therapy, including play and activity-based work', 'Helping the young person name and manage feelings', 'Working with parents on consistent, calm responses', 'Coordination with school where needed']),
  C('parenting', 'Parenting support', /parent/i,
    'Parenting brings joy and also strain: power struggles, worry about a child’s development, disagreements between parents, or simply not knowing what to try next.',
    ['Daily battles over routines, studies or screens', 'Feeling guilty, overwhelmed or out of ideas', 'Parents disagreeing on how to respond', 'Worry about a child’s behaviour or mood'],
    ['Understand what is behind a child’s behaviour', 'Practical, consistent strategies that fit your family', 'Look after your own stress as a parent', 'Strengthen the parent–child relationship']),
  C('relationships', 'Relationship difficulties', /relationship|marital|couple|breakup|trust|premarital|communication|intimate partner|interpersonal|attachment/i,
    'Relationships with a partner, spouse or the people closest to us can be the greatest support and the deepest source of pain. Repeated conflict, distance or broken trust can leave both people feeling alone.',
    ['The same arguments coming back again and again', 'Feeling unheard, criticised or shut out', 'Trust broken by an affair, secrecy or lies', 'Drifting apart, or living like flatmates', 'Anxiety about commitment, marriage or a breakup'],
    ['Learn to talk about hard things without escalating', 'Understand the patterns each person brings', 'Rebuild trust after a rupture, if both want to', 'Premarital sessions to start on firm ground']),
  C('family', 'Family conflict', /family/i,
    'Families carry history, expectations and roles. Conflict with parents, in-laws or siblings, or tension after a big change, can affect everyone in the home.',
    ['Constant arguments or cold silences at home', 'Feeling caught between family members', 'Conflict over marriage, career or living arrangements', 'Difficulty setting boundaries with relatives'],
    ['Space for each person to be heard', 'Understanding the patterns and roles at play', 'Communication and boundary-setting skills', 'Sessions individually or with family members together']),
  C('sexual-health', 'Sexual and intimacy concerns', /sex|intima/i,
    'Concerns about desire, performance, pain or intimacy are common and treatable, but often go unspoken because of embarrassment.',
    ['Low or mismatched desire between partners', 'Performance anxiety or difficulty with arousal', 'Pain or discomfort with intimacy', 'Distress or confusion about sexuality'],
    ['A confidential, non-judging space to talk', 'Clear information about what is going on', 'Exercises and approaches for individuals and couples', 'Referral for medical checks when needed']),
  C('grief', 'Grief and loss', /grief|loss|bereave/i,
    'Grief is the natural response to losing someone or something that mattered: a person, a relationship, health or a hoped-for future. It has no fixed timeline.',
    ['Waves of sadness, anger, guilt or numbness', 'Trouble accepting the loss', 'Finding it hard to function months later', 'Feeling disconnected from others'],
    ['A place to remember and talk about the loss', 'Making sense of complicated feelings like guilt or relief', 'Finding ways to carry the loss while living forward', 'Support with anniversaries and other hard moments']),
  C('trauma', 'Trauma and PTSD', /trauma|ptsd|post.traumatic/i,
    'Trauma is the lasting impact of events that overwhelmed your ability to cope, such as abuse, violence, accidents or loss. PTSD is one way it can show up.',
    ['Unwanted memories, flashbacks or nightmares', 'Feeling on edge, easily startled', 'Avoiding reminders of what happened', 'Feeling numb, ashamed or unsafe'],
    ['Build safety and steadiness first', 'Process memories at a pace you control', 'Trauma-focused approaches with good evidence', 'Reconnect with your body, relationships and sense of self']),
  C('addiction', 'Addiction and substance use', /addict|substance|porn|mobile|unhealthy coping/i,
    'Addiction is when a substance or behaviour, such as alcohol, drugs, gaming, phone use or pornography, keeps a hold even when it is causing harm.',
    ['Using more, or for longer, than you meant to', 'Trying to cut down and not managing', 'Cravings and irritability without it', 'Problems at work, in studies or relationships because of it'],
    ['Look honestly at the role it plays, without shame', 'Plan for cravings and high-risk moments', 'Build other ways to cope with stress and feelings', 'Involve family and medical care where helpful']),
  C('anger', 'Anger and emotional regulation', /anger|emotion(al)? regulation|regulat|managing (difficult )?emotions|difficulty managing|coping skills|reaction/i,
    'Strong emotions are normal. Difficulty regulating them means feelings like anger, hurt or anxiety rise fast and high, and are hard to bring down, sometimes leading to outbursts you later regret.',
    ['Snapping or shouting, then feeling guilty', 'Feeling flooded by emotion with no off-switch', 'Holding things in until they explode', 'Relationships strained by your reactions'],
    ['Spot early warning signs in body and mind', 'Skills to cool down before reacting', 'Understand what lies beneath the anger', 'Express needs clearly and assertively']),
  C('self-esteem', 'Self-esteem and confidence', /self[- ]?(esteem|doubt|efficacy|confidence)|confidence|boundar|identity/i,
    'Self-esteem is how you see and value yourself. When it is low, an inner critic can hold you back at work, in relationships and in trying new things.',
    ['Constant comparison with others', 'Doubting your abilities despite evidence', 'Difficulty saying no or asking for what you need', 'Feeling not good enough or a fraud'],
    ['Notice and answer the inner critic', 'Build confidence through small, real steps', 'Set boundaries and speak up', 'Explore where the beliefs came from']),
  C('sleep', 'Sleep difficulties', /sleep/i,
    'Trouble falling asleep, staying asleep or waking too early affects mood, focus and health. Sleep problems often sit alongside stress, anxiety or low mood.',
    ['Lying awake with a busy mind', 'Waking at night and not getting back to sleep', 'Feeling unrefreshed in the morning', 'Daytime tiredness and irritability'],
    ['CBT for insomnia, the first-line treatment', 'A routine that supports the body clock', 'Techniques to quieten a racing mind at night', 'Addressing worries that keep you awake']),
  C('bipolar', 'Bipolar disorder', /bipolar/i,
    'Bipolar disorder involves episodes of depression and episodes of unusually high or irritable mood and energy (mania or hypomania), with periods of more stable mood between.',
    ['Periods of very high energy, little need for sleep, racing ideas', 'Risky spending or decisions during high phases', 'Deep low periods', 'Mood shifts that disrupt work and relationships'],
    ['Usually alongside psychiatric care and medication', 'Learn your early warning signs and triggers', 'Build routines that protect mood stability', 'Involve family in a relapse-prevention plan']),
  C('psychosis', 'Schizophrenia and psychosis', /schizo|psychot/i,
    'Psychosis is when a person loses some contact with reality, such as hearing or seeing things others do not, or holding beliefs that others find hard to follow. Schizophrenia is one condition where this occurs.',
    ['Hearing voices or seeing things others do not', 'Unusual or fixed beliefs, often fearful', 'Confused thinking or speech', 'Withdrawing from people and daily activities'],
    ['Works alongside psychiatric treatment', 'Coping strategies for distressing experiences', 'Support for daily routine, work and relationships', 'Family education and support']),
  C('personality', 'Personality-related difficulties', /personality (dis|rel)/i,
    'Personality difficulties are long-standing patterns in how a person thinks, feels and relates to others that cause repeated distress or conflict.',
    ['Intense, unstable relationships', 'Strong emotions that shift quickly', 'A shaky or changing sense of who you are', 'Patterns that repeat despite wanting to change'],
    ['Longer-term, structured therapy such as DBT-informed work', 'Skills for emotions, relationships and distress', 'Understanding patterns and their roots', 'A consistent therapeutic relationship']),
  C('eating', 'Eating disorders', /eating/i,
    'Eating disorders involve a troubled relationship with food, weight and body image, such as restricting, bingeing or purging, and can affect physical health.',
    ['Preoccupation with food, weight or shape', 'Strict rules about eating', 'Eating large amounts with a sense of loss of control', 'Guilt or secrecy around food'],
    ['Specialist therapy approaches for eating disorders', 'Working with doctors and dietitians on physical health', 'Addressing body image and self-worth', 'Involving family where appropriate']),
  C('life-transitions', 'Life transitions and adjustment', /transition|adjust/i,
    'Big changes, such as moving country, marriage, a new baby, a new job, retirement or illness, can unsettle even when they are wanted.',
    ['Feeling unsettled, anxious or low after a change', 'Missing your old life or people', 'Trouble finding your feet in a new role', 'Questioning who you are now'],
    ['Make sense of the change and what it means to you', 'Grieve what was lost while building what is new', 'Practical coping and planning', 'Find support in the new setting']),
  C('loneliness', 'Loneliness', /loneli/i,
    'Loneliness is the painful gap between the connection you have and the connection you want. It can happen in a crowd, in a marriage or far from home.',
    ['Feeling unseen or left out', 'Few people to talk to honestly', 'Withdrawing even though you want company', 'Overthinking social situations'],
    ['Understand what is keeping connection out of reach', 'Small, doable steps to reach out', 'Ease social anxiety that gets in the way', 'Build a kinder relationship with yourself']),
  C('career', 'Career confusion', /career/i,
    'Not knowing which path to take, or feeling stuck in the wrong one, can weigh heavily, especially with family expectations in the mix.',
    ['Feeling lost about what to study or pursue', 'Pressure from family or comparison with peers', 'Fear of making the wrong choice', 'Dissatisfaction with your current path'],
    ['Clarify your values, strengths and interests', 'Psychometric assessment where useful', 'Work through fear and indecision', 'Plan concrete next steps']),
  C('perinatal', 'Pregnancy, postpartum and menopause', /partum|menopaus|perinatal/i,
    'Pregnancy, the months after birth and the years around menopause bring hormonal and life changes that can affect mood, sleep and identity.',
    ['Low mood, anxiety or tearfulness after birth', 'Intrusive worries about the baby', 'Mood changes, poor sleep or brain fog around menopause', 'Feeling unlike yourself'],
    ['A space to talk without judgment', 'Strategies for mood, sleep and anxiety', 'Support for partners and family', 'Coordination with your doctor']),
  C('crisis', 'Crisis, suicide and self-harm', /suicid|self.harm|crisis|acute distress/i,
    'Thoughts of ending your life or hurting yourself are a sign of overwhelming pain, not weakness. Help is available. If you are in immediate danger, call 112 or go to the nearest emergency department now.',
    ['Thinking about death or suicide', 'Hurting yourself to cope with feelings', 'Feeling hopeless or a burden to others', 'Overwhelming distress after a sudden event'],
    ['Immediate safety planning', 'Understanding and easing the pain behind the urges', 'Skills to get through intense moments', 'Connecting with emergency and psychiatric care when needed']),
  C('somatic', 'Body-based and dissociative concerns', /somatic|dissociat|mind.body|nervous system/i,
    'Sometimes distress shows up in the body, through pain, fatigue or other symptoms, or as feeling detached from yourself or your surroundings.',
    ['Physical symptoms that tests do not fully explain', 'Feeling detached, foggy or unreal', 'Gaps in memory during stress', 'A body that feels constantly on alert'],
    ['Understand the mind–body link without dismissing symptoms', 'Grounding and nervous-system regulation skills', 'Gentle work with stress and past experiences', 'Coordination with your doctor']),
  C('cognitive', 'Memory and cognitive difficulties', /memory|cognitive (retrain|rehab|diff)|geriatric/i,
    'Problems with memory, attention or thinking can follow illness, injury or ageing, and can affect independence and confidence.',
    ['Forgetting recent events or conversations', 'Trouble concentrating or following conversations', 'Slower thinking or planning', 'Worry about changes in an older relative'],
    ['Cognitive assessment', 'Retraining and rehabilitation exercises', 'Practical aids and routines', 'Support for families and carers']),
  C('assessments', 'Psychological assessments', /psychometric|assessment/i,
    'Psychological assessments use standardised tests to understand thinking, learning, personality, mood or attention, and can clarify what is going on and what will help.',
    ['Questions about learning or attention in a child', 'Wanting clarity on a possible diagnosis', 'Career or aptitude decisions', 'A report needed for school or work'],
    ['The right tests chosen for the question', 'Clear feedback in plain language', 'Practical recommendations', 'A plan for therapy if needed']),
  C('personal-growth', 'Personal growth and well-being', /growth|happiness|well-?being|mindful|relaxation|personality development|resilien|self-development|time management/i,
    'Therapy is not only for problems. Many people come to understand themselves better, build resilience or live more in line with what matters to them.',
    ['Feeling stuck or flat, without a clear problem', 'Wanting to understand your patterns', 'Wanting more calm, focus or meaning', 'Preparing for a new chapter'],
    ['Clarify values and goals', 'Mindfulness and relaxation practices', 'Build habits that last', 'A thoughtful space for reflection']),
  C('talking-therapy', 'Talking therapy and general concerns', /cbt|cognitive behavio|psychodynamic|behaviou?r(al)? therap|interventions|psychological|tailored/i,
    'Many concerns do not fit a neat label. Talking therapy, including CBT, psychodynamic and behaviour therapy, offers a structured, confidential space to work through whatever is weighing on you.',
    ['Feeling not quite yourself for a while', 'A mix of stress, mood and relationship worries', 'Wanting to understand why you react as you do', 'Not sure where to start'],
    ['An initial session to understand what you need', 'An approach chosen to fit you', 'Clear goals and regular reviews', 'Referral if another kind of support would help more']),
];

const BY_SLUG = Object.fromEntries(CONCERNS.map((c) => [c.slug, c]));
export const CONCERN_SLUGS = CONCERNS.map((c) => c.slug);
export const findConcern = (slug) => BY_SLUG[slug] || null;

/**
 * The concern a free-text area_of_expertise value is about, judged by the term it leads
 * with: "Anxiety, Depression and Grief" → anxiety. Falls back to talking-therapy, so
 * every chip has a page.
 */
export function concernFor(raw) {
  const text = String(raw || '').replace(/[-_]+/g, ' ').trim();
  let best = null;
  let at = Infinity;
  CONCERNS.forEach((c) => {
    const m = c.match.exec(text);
    if (m && m.index < at) { best = c; at = m.index; }
  });
  return best || BY_SLUG['talking-therapy'];
}

export const concernSlugFor = (raw) => concernFor(raw).slug;

/**
 * A short, one- or two-sentence explanation of a concern for the popup a "Can help you
 * with" chip opens: the first sentence of `what`, plus the second when both together
 * stay short.
 */
export function shortAbout(concern) {
  const parts = String(concern?.what || '').match(/[^.!?]+[.!?]+(\s|$)/g) || [concern?.what || ''];
  const first = parts[0].trim();
  const two = `${first} ${(parts[1] || '').trim()}`.trim();
  return parts[1] && two.length <= 220 ? two : first;
}
