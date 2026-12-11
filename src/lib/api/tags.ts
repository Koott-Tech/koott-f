/**
 * The Next cache tags server reads carry (AD-8, story 1.2). A `public` section
 * read made on the server passes `next: { revalidate, tags: [TAG.x] }`; koott-b
 * expires them through POST /api/revalidate with the shared secret and a list
 * of these names. Adding a tag: add it here, tag the reads, and have the koott-b
 * code path that changes the data send it (stories 6.2, 6.3, 8.1, 15.2).
 */

export const TAG = {
  therapists: 'therapists',
  blog: 'blog',
  events: 'events',
  careers: 'careers',
  plans: 'plans',
  pages: 'pages',
} as const;

export type Tag = (typeof TAG)[keyof typeof TAG];

export const TAGS: readonly Tag[] = Object.values(TAG);

export const isTag = (value: unknown): value is Tag => typeof value === 'string' && (TAGS as readonly string[]).includes(value);
