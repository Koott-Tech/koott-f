import { CONDITION_SLUGS } from '@/data/conditions';
import { STATIC_PAGE_SLUGS as DATA_STATIC } from '@/data/koottStaticPages';
import { CONDITION_PAGE_SLUGS, SERVICE_PAGE_SLUGS, STATIC_PAGE_SLUGS } from '@/data/servicePageSlugs';

describe('servicePageSlugs', () => {
  it('lists the 45 condition pages, in the data order', () => {
    expect(CONDITION_PAGE_SLUGS).toEqual(CONDITION_SLUGS);
    expect(CONDITION_PAGE_SLUGS).toHaveLength(45);
  });

  it('lists every ported koott.in page, in the data order: the first 21, and none of them lost since', () => {
    expect(STATIC_PAGE_SLUGS).toEqual(DATA_STATIC);
    expect(STATIC_PAGE_SLUGS.length).toBeGreaterThanOrEqual(21);
  });

  it('is every URL of app/[conditionSlug], none twice', () => {
    expect(SERVICE_PAGE_SLUGS).toHaveLength(45 + STATIC_PAGE_SLUGS.length);
    expect(new Set(SERVICE_PAGE_SLUGS).size).toBe(SERVICE_PAGE_SLUGS.length);
  });
});
