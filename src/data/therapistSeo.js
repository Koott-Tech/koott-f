/**
 * Names, titles and descriptions of the therapist pages koott.in published,
 * keyed by the /service-page/<slug> URL (story 15.1, R2). Copied from the live pages on
 * 2026-12-08 (e2e/seo/baseline.json): Wix let each one be written by hand, so
 * they cannot be derived from the therapist record and are kept here so search
 * results read the same after the move.
 *
 * `name` is the person the live page is about: its h1, or the name its title
 * gives where the h1 is a Wix service's old name (fathima-liana, shuhaima-katti).
 * lib/therapistSlug's findBySlug opens that person before any loose match, so a
 * Wix slug that is not the name's slug still opens the right therapist.
 *
 * A therapist not listed here gets "{Name} | Koott" and their short description
 * (lib/therapistSeo.js). When koott-b grows seo_title / seo_description on the
 * psychologist record, those win and this file can be retired.
 */

export const THERAPIST_SEO = {
  'adheeba-beevi-bk': {
    name: 'Adheeba Beevi BK',
    title: 'Adheeba Beevi | Malayali Psychologist and Counselor at Koott',
    description: 'Adheeba Beevi, top Malayali therapist, offers counseling for stress, anxiety, relationships, and more. Specialize in adolescent mental health. Book a session now!',
  },
  'akash-mohan': {
    name: 'Akash Mohan',
    title: 'Book Akash Mohan | Online Clinical Psychologist Kerala',
    description: 'Looking for a Clinical Psychologist? Book online sessions with Akash Mohan for anxiety, relationships, trauma, child therapy, and emotional wellbeing support.',
  },
  'aswathy-sampath': {
    name: 'Aswathy Sampath',
    title: 'Aswathy Sampath | Malayali Clinical Psychologist at Koott',
    description: 'Aswathy Sampath, a registered clinical psychologist can help. Untangle your thoughts and improve your mental well-being. Book your consultation today!',
  },
  'athulya-o': {
    name: 'Athulya O',
    title: 'Athulya | Malayali Psychologist and Counselor at Koott',
    description: 'Athulya, a top Malayali therapist, offers counseling for stress, anxiety, relationships & more. Create a happier, healthier you! Book a Session Now!',
  },
  'ayisha-nejili': {
    name: 'Ayisha Nejili',
    title: 'Ayisha Nejili | Clinical Psychologist & Child Specialist',
    description: 'Book online therapy sessions with Ayisha Nejili, Clinical Psychologist. Support for child concerns, anxiety, emotions, and wellbeing.',
  },
  'dr-aswathi-usha-raman': {
    name: 'Dr. Aswathi Usha Raman',
    title: 'Dr. Aswathi Raman | Consultant Psychologist Online | Koott',
    description: 'Book online therapy with Dr. Aswathi Raman, Consultant Psychologist with 8+ years experience. Expert care for anxiety, trauma, relationships, and couples.',
  },
  'dr-aswathy-balan': {
    name: 'Dr. Aswathy Balan',
    title: 'Dr. Aswathy Balan | Malayali Psychiatrist at Koott',
    description: 'Dr. Aswathy Balan, a top Malayali psychiatrist, offers consultations & medication reviews for depression, anxiety, addiction & more. Book Session Now!',
  },
  'dr-athullya-nair': {
    name: 'Dr. Athullya Nair',
    title: 'Dr Athulya Nair | Malayali Clinical Psychologist at Koott',
    description: 'Athulya Nair, a registered clinical psychologist, can help. Untangle your thoughts and improve your mental well-being. Book your consultation today!',
  },
  'dr-gayathri-vijayalakshmi': {
    name: 'Dr. Gayathri Vijayalakshmi',
    title: 'Dr. Gayathri Vijayalakshmi | Malayali Psychiatrist at Koott',
    description: 'Dr. Gayathri Vijayalakshmi, a top Malayali psychiatrist, offers consultations & medication reviews for depression, anxiety, addiction & more. Book Session Now!',
  },
  'dr-sangeetha-o-s-1': {
    name: 'Dr. Sangeetha O S',
    title: 'Dr. Sangeetha | Malayali Psychiatrist at Koott',
    description: 'Dr. Sangeetha, a top Malayali psychiatrist, offers consultations & medication reviews for depression, anxiety, addiction & more. Book Session Now!',
  },
  'dr-thaniya-k-leela': {
    name: 'Dr. Thaniya K Leela',
    title: 'Dr Thaniya K Leela | Consultant Psychologist | Koott',
    description: 'Book online therapy with Dr Thaniya K Leela, PhD psychologist with 7+ years experience in trauma, parenting, relationships, and wellbeing.',
  },
  'fathima-hiba': {
    name: 'Fathima Hiba',
    title: 'Fathima Hiba | Malayali Psychologist and Counselor at Koott',
    description: 'Fathima Hiba, top Malayali therapist, offers counseling for stress, anxiety, relationships, and more. Specialize in adolescent mental health. Book a session now!',
  },
  'fathima-liana': {
    name: 'Liana Sameer',
    title: 'Liana Sameer | Malayali Psychologist and Counselor at Koott',
    description: 'Book your appointment with Liana Sameer, a trusted mental health service provider in Calicut, Kerala. Discover Liana\'s expert care today.',
  },
  'irene-mariam': {
    name: 'Irene Cherian',
    title: 'Irene Mariam | Malayali Psychologist and Counselor at Koott',
    description: 'Book your appointment with Irene Mariam, a trusted mental health service provider in Calicut, Kerala. Discover Irene\'s expert care today.',
  },
  'jalita-james': {
    name: 'Jalita James',
    title: 'Jalita James | Malayali Psychologist and Counselor at Koott',
    description: 'Jalita James, a top Malayali therapist, offers counseling for stress, anxiety, relationships & more. Create a happier, healthier you! Book a Session Now!',
  },
  'jerin-abraham-k': {
    name: 'Jerin Abraham K',
    title: 'Jerin Abraham | Malayali Psychologist and Counselor at Koott',
    description: 'Book your appointment with Jerin Abraham, a trusted mental health service provider in Calicut, Kerala. Discover Jerin\'s expert care today.',
  },
  'koottukaari': {
    name: 'Koottukaari',
    title: 'Koottukaari | Koott',
    description: 'At Koott, we understand the emotional, psychological, and practical challenges of contemplating divorce. Our Pre-Divorce Counselling Package is a structured approach to help couples and individuals make informed decisions during this critical time. This package includes: 1. Couple Session (Together): Gain insights into shared challenges and dynamics. 2. Single Session (Individual 1): Explore personal concerns and feelings. 3. Single Session (Individual 2): Understand individual needs and perspectives. 4. Couple Session (Together): Finalize the outcomes and strategies for the future. During these sessions, our experienced therapist, Aswathy Ramen, will help you explore your situation, feelings, and personality traits, guiding you toward a decision that aligns with your values and well-being. Who Should Attend Couples considering separation or divorce. Individuals seeking clarity about their relationships. Those who want to ensure they are making the right decision for their families and future. Why Should Attend To gain a neutral, professional perspective on your relationship challenges. To address unresolved feelings and concerns in a safe space. To minimize potential guilt, regrets, or misunderstandings. What You Will Gain A deeper understanding of the relationship dynamics. Clarity on whether reconciliation or separation is the right step. Tools and strategies to navigate the next phase of life effectively. > Pre-Divorce Package (4 sessions): ₹9999',
  },
  'koottukaari-1': {
    name: 'Koottukaari +',
    title: 'Koottukaari + | Koott',
    description: 'At Koott, we understand the emotional, psychological, and practical challenges of contemplating divorce. Our Pre-Divorce Counselling Package is a structured approach to help couples and individuals make informed decisions during this critical time. This package includes: 1. Couple Session (Together): Gain insights into shared challenges and dynamics. 2. Single Session (Individual 1): Explore personal concerns and feelings. 3. Single Session (Individual 2): Understand individual needs and perspectives. 4. Couple Session (Together): Finalize the outcomes and strategies for the future. During these sessions, our experienced therapist, Aswathy Ramen, will help you explore your situation, feelings, and personality traits, guiding you toward a decision that aligns with your values and well-being. Who Should Attend Couples considering separation or divorce. Individuals seeking clarity about their relationships. Those who want to ensure they are making the right decision for their families and future. Why Should Attend To gain a neutral, professional perspective on your relationship challenges. To address unresolved feelings and concerns in a safe space. To minimize potential guilt, regrets, or misunderstandings. What You Will Gain A deeper understanding of the relationship dynamics. Clarity on whether reconciliation or separation is the right step. Tools and strategies to navigate the next phase of life effectively. > Pre-Divorce Package (4 sessions): ₹9999',
  },
  'midhun-ramesh': {
    name: 'Midhun Ramesh',
    title: 'Midhun Ramesh | Malayali Psychologist and Counselor at Koott',
    description: 'Midhun Ramesh, top Malayali therapist, offers counseling for stress, anxiety, relationships, and more. Specialize in adolescent mental health. Book a session now!',
  },
  'neeraja-s-mahesh': {
    name: 'Neeraja S Mahesh',
    title: 'Neeraja S | Malayali Psychologist and Counselor at Koott',
    description: 'Book your appointment with Neeraja, a trusted mental health service provider in Calicut, Kerala. Discover Neeraja\'s expert care today.',
  },
  'nikita-elizabeth-roy': {
    name: 'Nikita Elizabeth Roy',
    title: 'Nikita Elizabeth Roy | Malayali Psychologist and Counsellor at Koott',
    description: 'Consult Nikita Elizabeth Roy, a qualified psychologist providing evidence-based therapy for anxiety, depression, stress, relationship concerns, and overall mental wellness through confidential online sessions.',
  },
  'nisha-p-joy': {
    name: 'Nisha P Joy',
    title: 'Nisha Joy | Malayali Psychologist and Counselor at Koott',
    description: 'Nisha Joy, top Malayali therapist, offers counseling for stress, anxiety, relationships, and more. Specialize in adolescent mental health. Book a session now!',
  },
  'pameela-ajithkumar': {
    name: 'Pameela Ajithkumar',
    title: 'Pameela Ajithkumar | Malayali Consultant Psychologist - Koott Psychologist',
    description: 'Book your session with Pameela Ajithkumar | Malayali Consultant Psychologist in Calicut. Expert mental health services by Pameela Ajithkumar.',
  },
  'prijitha': {
    name: 'Prijitha',
    title: 'Prajitha | Malayali Clinical Psychologist at Koott',
    description: 'Prajitha, a registered clinical psychologist can help. Untangle your thoughts and improve your mental well-being. Book your consultation today!',
  },
  'r-arun': {
    name: 'R ARUN',
    title: 'Book R Arun | Online Clinical Psychologist Kerala',
    description: 'Looking for a Clinical Psychologist? Book online sessions with Arun for anxiety, relationships, trauma, child therapy, and emotional wellbeing support.',
  },
  'ranina-najeeb': {
    name: 'Ranina Najeeb',
    title: 'Ranina Najeeb | Malayali Psychologist and Counselor at Koott',
    description: 'Ranina Najeeb, a top Malayali therapist, offers counseling for stress, anxiety, relationships & more. Create a happier, healthier you! Book a Session Now!',
  },
  'renima-k-prema-1': {
    name: 'Renima K Prema',
    title: 'Renima | Malayali Queer Affirmative Therapist - Koott Psychologist',
    description: 'Reniama is Compassionate, evidence-based therapy for adolescents and adults. Specialises in anxiety, mood concerns, self-esteem, and LGBTQIA+ support. Uses CBT, behavioural methods, and queer-affirmative approaches with cultural sensitivity.',
  },
  'shuhaima-katti': {
    name: 'Shuhaima Hanna Katti',
    title: 'Shuhaima Hanna Katti | Psychologist and Counselor at Koott',
    description: 'Feeling stressed or unconfident? Shuhaima Hanna Katti, Malayali Consultant Psychologist, can help with stress, anxiety, and self-doubt. Start at ₹1299/session.',
  },
  'sonu-joseph': {
    name: 'Sonu Joseph',
    title: 'Sonumol Joseph | Malayali Psychologist and Counselor at Koott',
    description: 'Book your appointment with Sonumol Joseph, a trusted mental health service provider in Calicut, Kerala. Discover expert care today.',
  },
  'soumyata-pc': {
    name: 'Soumyata PC',
    title: 'Soumyata PC | Malayali Consultant Psychologist - Koott Psychologist',
    description: 'Book your session with Soumyata | Malayali Consultant Psychologist in Calicut. Expert mental health services by Soumyata.',
  },
  'sreelakshmi-n': {
    name: 'Sreelakshmi N',
    title: 'Sreelakshmi | Malayali Psychologist and Counsellor at Koott',
    description: 'Consult Sreelakshmi, a qualified psychologist providing evidence-based therapy for anxiety, depression, stress, relationship concerns, and overall mental wellness through confidential online sessions.',
  },
  'sreerag-babu': {
    name: 'Sreerag Babu',
    title: 'Sreerag | Affordable Male Malayali Psychologist at Koott',
    description: 'Book your session with Sreerag, a trusted psychologist in Calicut offering compassionate mental health care.',
  },
  'swathi-t-o': {
    name: 'Swathi T O',
    title: 'Sathi T O | Malayali Consultant Psychologist - Koott Psychologist',
    description: 'Book your session with Sathi | Malayali Consultant Psychologist in Calicut. Expert mental health services by Sathi.',
  },
  'thejaswini-m-r': {
    name: 'Thejaswini M R',
    title: 'Thejaswini M R | Malayali Psychologist and Counsellor at Koott',
    description: 'Consult Thejaswini, a qualified psychologist providing evidence-based therapy for anxiety, depression, stress, relationship concerns, and overall mental wellness through confidential online sessions.',
  },
  'thresiamma-g': {
    name: 'Thresiamma G',
    title: 'Thresiamma G | Malayali Clinical Psychologist - Koott Psychologist',
    description: 'Thresiamma G is an RCI-licensed Clinical Psychologist offering CBT, DBT, trauma-informed, and queer-affirmative therapy for individuals, couples, and families.',
  },
  'zuhana-r-iqbal': {
    name: 'Zuhana R Iqbal',
    title: 'Zuhana Iqbal | Malayali Psychologist and Counsellor at Koott',
    description: 'Consult Zuhana, a qualified psychologist providing evidence-based therapy for anxiety, depression, stress, relationship concerns, and overall mental wellness through confidential online sessions.',
  },
};
