// Curated reviews, as koott-b 3.13 answers GET /public/reviews. Home (story
// 3.15) reads them on the server for Trust's review cards.

/** GET /public/reviews → data. The two seeded quotes (3.13), one with every part filled. */
export const curatedReviews = () => ({
  reviews: [
    {
      id: '0c3a1e00-0000-4000-8000-000000000001',
      quote: 'Saying it in Malayalam made all the difference. I felt understood from the first session.',
      initials: 'A.',
      rating: 5,
      concern: 'Anxiety',
      sessions: 6,
      reviewedOn: '2026-11-21',
    },
    {
      id: '0c3a1e00-0000-4000-8000-000000000002',
      quote: 'Booked at night and talked the same evening. Simple and private.',
      initials: 'R.',
      rating: 5,
      concern: null,
      sessions: null,
      reviewedOn: null,
    },
  ],
});
