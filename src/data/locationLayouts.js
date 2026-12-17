/**
 * The city pages the 12 Dec Figma draws (story 7.1): which of the page's own
 * scraped sections (data/koottStaticPages, generated, never hand-edited) goes
 * into which part of the frame. The words stay in the data; `at('S2.p3')`
 * reads them (lib/servicePage/adapters pickerOf). Every other ported page
 * uses the generic layout (simplePageOf).
 *
 *   Kochi  /best-psychologist-in-kochi              frame 10348:7507
 *   Dubai  /malayalam-online-counselling-in-dubai   frame 10367:7658
 *
 * FRAME_HEADINGS are headings the frames draw that the scrape folded into the
 * text or lost ("Conclusion Opting for therapy…"): held for copy review (H111).
 * `dropped` lists the data each layout leaves out on purpose (held, H110, H112).
 */

import { splitTitled } from '@/lib/servicePage/adapters';

const p = (text) => (text ? { kind: 'p', text } : null);
const h3 = (text) => (text ? { kind: 'h3', text } : null);
const h2 = (text) => (text ? { kind: 'h2', text } : null);
const list = (items) => items.filter(Boolean);
const text = (props) => ({ kind: 'text', props: { ...props, blocks: list(props.blocks || []) } });
const titled = (lines) => lines.filter(Boolean).map((l) => splitTitled(l) || { body: l });

export const FRAME_HEADINGS = {
  kochiBio: ['Hey, meet Aswathy!', 'Clinical psychologist in Kochi'],
  kochiTypes: 'Types of Online Therapy provided by Psychologists in Kochi',
  kochiBenefits: 'Benefits of Getting Online Counselling in Kochi',
  kochiBandEyebrow: 'Healing Starts Here.',
  kochiOnline: 'Online Counseling: The Convenient Choice:',
  kochiHospitals: 'Psychiatry Options in Kochi: Hospitals',
  kochiConclusion: 'Conclusion',
};

const BOOK = { label: 'Book a Session', href: '/book-malayali-psychologists' };

export const LOCATION_LAYOUTS = {
  'best-psychologist-in-kochi': {
    photo: '/design/service/kochi.webp',
    // S1.p1-7: the scraped therapist cards' lines and slot times; the row of live cards replaces them.
    dropped: ['S1.p1-7', 'S3 (repeat of S2.c0)'],
    build: (at) => {
      const conclusion = String(at('S4.p7') || '').replace(/^Conclusion\s+/, '');
      return [
        text({
          title: at('S0.heading'),
          blocks: [{ kind: 'bio', photo: '/design/service/aswathy.webp', lines: FRAME_HEADINGS.kochiBio, paragraphs: list([at('S0.p0')]) }],
        }),
        { kind: 'therapists', props: { eyebrow: at('S1.p0'), title: at('S1.heading'), moreHref: '/book-malayali-psychologists', moreLabel: 'View More' } },
        text({
          title: at('S2.heading'),
          blocks: [
            p(at('S2.p0')),
            at('S2.p1') && { kind: 'quote', text: at('S2.p1') },
            h2(FRAME_HEADINGS.kochiTypes),
            p(at('S2.p2')),
            { kind: 'darkList', items: titled(at('S2.p3-4')) },
            p(at('S2.p5')),
            { kind: 'numbered', items: titled(at('S2.p6-10')) },
            p(at('S2.p11')),
            h2(FRAME_HEADINGS.kochiBenefits),
            p(at('S2.p12')),
            { kind: 'darkList', items: titled(at('S2.p13-18')) },
            p(at('S2.p19')),
          ],
        }),
        at('S2.c0.title') && {
          kind: 'band',
          props: { tone: 'lime', eyebrow: FRAME_HEADINGS.kochiBandEyebrow, title: at('S2.c0.title'), text: at('S2.c0.body'), action: BOOK },
        },
        text({
          title: at('S2.c1.title'),
          blocks: [
            at('S2.c1.body') && { kind: 'quote', text: at('S2.c1.body') },
            p(at('S2.p20')),
            p(at('S2.p21')),
            h2(at('S2.c2.title')),
            p(at('S2.c2.body')),
            p(at('S2.p22')),
          ],
        }),
        text({
          title: at('S4.heading'),
          blocks: [
            p(at('S4.p0')),
            h3(FRAME_HEADINGS.kochiOnline),
            p(at('S4.p1')),
            p(at('S4.p2')),
            h3(at('S4.c0.title')),
            p(at('S4.c0.body')),
            p(at('S4.p3')),
            h2(FRAME_HEADINGS.kochiHospitals),
            p(at('S4.p4')),
            { kind: 'numbered', items: titled(at('S4.c0.items')) },
            p(at('S4.p5')),
            h2(at('S4.c1.title')),
            { kind: 'darkList', items: titled([at('S4.c1.body'), at('S4.p6')]) },
            conclusion && h2(FRAME_HEADINGS.kochiConclusion),
            p(conclusion),
          ],
        }),
      ];
    },
  },

  'malayalam-online-counselling-in-dubai': {
    photo: '/design/service/dubai.webp',
    verifier: null, // the frame draws no Verified by pill
    // The hero line is the first section's paragraph (its heading is the title); the intro follows it.
    subtitle: (at) => list([at('S0.p0'), at('intro')]),
    dropped: ['S2, S5, S12, S14 (repeats)', 'S6.c0.body and S7 (the video player hint)'],
    build: (at) => {
      const helplines = at('S11.c2.items').map((s) => {
        const m = String(s).replace(/^📞\s*/, '').match(/^(.*?:)\s*(.+)$/);
        return m ? { label: m[1], number: m[2] } : { label: '', number: s };
      });
      const quotes = at('S13.p0-2').map((q) => ({ quote: String(q).replace(/^["“]|["”]$/g, '').trim(), who: '' }));
      return [
        { kind: 'therapists', props: { title: at('S6.heading'), moreHref: '/book-malayali-psychologists', moreLabel: 'View More' } },
        text({
          title: at('S6.c0.title'),
          blocks: [
            { kind: 'bio', paragraphs: list(at('S6.p0-2')) },
            { kind: 'bio', photo: '/design/service/aswathy.webp', paragraphs: list(at('S6.p3-5')) },
          ],
        }),
        text({
          title: at('S3.heading'),
          blocks: [
            at('S3.p0') && { kind: 'quote', text: at('S3.p0') },
            p(at('S3.p1')),
            p(at('S3.p2')),
            p(at('S3.p3')),
          ],
        }),
        text({
          title: at('S1.heading'),
          tone: 'warm',
          blocks: [
            p(at('S1.p0')),
            { kind: 'tiles', items: [0, 1, 2, 3].map((i) => ({ title: at(`S1.c${i}.title`), body: at(`S1.c${i}.body`) })).filter((t) => t.title) },
            at('S1.p1') && { kind: 'quote', text: at('S1.p1') },
          ],
        }),
        text({
          title: at('S4.heading'),
          blocks: [p(at('S4.p0')), p(at('S4.p1')), p(at('S4.p2'))],
        }),
        text({
          title: at('S8.heading'),
          tone: 'warm',
          blocks: [
            { kind: 'darkList', items: titled(at('S8.p0-8')) },
            p(at('S8.p9')),
          ],
        }),
        text({
          title: at('S9.heading'),
          blocks: at('S9.p0-3').map(p),
        }),
        text({
          title: at('S10.heading'),
          blocks: [
            p(at('S10.p0')),
            p(at('S10.p1')),
            h3(at('S10.c0.title')),
            { kind: 'numbered', items: titled(at('S10.c0.items')) },
          ],
        }),
        text({
          title: at('S11.c0.title'),
          tone: 'warm',
          blocks: [
            p(at('S11.c0.body')),
            p(at('S11.p0')),
            p(at('S11.p1')),
            { kind: 'darkList', title: at('S11.p2'), items: titled(at('S11.c0.items')) },
            p(at('S11.p3')),
          ],
        }),
        text({
          title: at('S11.c1.title'),
          blocks: [
            p(at('S11.c1.body')),
            { kind: 'hospitals', label: at('S11.c1.title'), items: at('S11.c1.items') },
            p(at('S11.p4')),
            helplines.length && {
              kind: 'helpline',
              title: at('S11.c2.title'),
              body: at('S11.c2.body'),
              lead: at('S11.p5'),
              lines: helplines,
              notes: list([at('S11.p6')]),
              closing: at('S11.p7'),
            },
          ],
        }),
        at('S11.c3.title') && {
          kind: 'band',
          props: { tone: 'lime', title: at('S11.c3.title'), text: at('S11.c3.body'), action: BOOK },
        },
        quotes.length && { kind: 'reviews', props: { title: at('S13.heading'), items: quotes } },
        at('S15.c0.title') && {
          kind: 'faq',
          props: {
            title: at('S15.heading'),
            items: [{ q: at('S15.c0.title'), a: list([at('S15.c0.body'), at('S15.p0')]) }],
          },
        },
      ];
    },
  },
};

export default LOCATION_LAYOUTS;
