import Image from 'next/image';
import look from './Look.module.css';

/** Where each screen's clouds sit, at 402 wide (Figma 10902:8371, 10903:8038, 10903:8065, 10903:8013). */
const CLOUDS = {
  review: [{ width: 320, height: 159, left: 'calc(50% + 13px)', top: 62, opacity: 0.42, filter: 'blur(2.5px)' }],
  booked: [
    { width: 420, height: 209, left: 'calc(50% - 61px)', top: 120, opacity: 0.4, filter: 'blur(3.5px)' },
    { width: 380, height: 181, left: 'calc(50% - 391px)', top: 500, opacity: 0.38, filter: 'blur(3.5px)' },
  ],
  confirming: [{ width: 380, height: 181, left: 'calc(50% - 391px)', top: 500, opacity: 0.38, filter: 'blur(3.5px)' }],
  ticket: [
    { width: 380, height: 189, left: 'calc(50% - 391px)', top: 84, opacity: 0.38, filter: 'blur(3.5px)' },
    { width: 400, height: 190, left: 'calc(50% - 11px)', top: 590, opacity: 0.36, filter: 'blur(3.5px)' },
  ],
};
/** One screen: Booked's clouds fade into the ticket's. */
const MOMENT = ['booked', 'ticket'];
const TONE = { review: look.skyReview, confirming: look.skyWhite, booked: look.skyBooked, ticket: look.skyBooked };

/**
 * The sky of Review and pay, the Booked moment, the ticket and Confirming: a gradient with one or
 * two clouds that drift 24 px in 40 s and back (.km-loop-cloud; still under reduced
 * motion). Decoration: it fills its positioned parent, behind what is in it.
 *
 *   <Sky scene="review" />   'review' | 'booked' | 'ticket' | 'confirming'
 */
export function Sky({ scene }) {
  const scenes = MOMENT.includes(scene) ? MOMENT : [scene];
  const clouds = scenes.flatMap((of) => CLOUDS[of].map((c) => ({ of, ...c })));
  return (
    <span className={`${look.sky} ${TONE[scene]}`} aria-hidden="true" data-sky={scene}>
      {clouds.map(({ of, ...c }) => (
        <Image
          key={`${of}${c.top}`} src="/design/objects/cloud.webp" alt="" width={c.width} height={c.height}
          className={`${look.cloud} km-loop-cloud`} style={{ ...c, maxWidth: 'none', opacity: of === scene ? c.opacity : 0 }} unoptimized
        />
      ))}
    </span>
  );
}

export default Sky;
