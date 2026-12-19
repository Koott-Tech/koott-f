/**
 * The refund promise (D2.4; Figma 10699:13192, restyled to 10707:11887 on 19 Dec:
 * the 3D coin, bold title, violet-50 tile), the tile Figma puts between the 3rd and 4th therapist card:
 * Figma's rupee-coin art beside "100% refund. Koott promise." and its notice,
 * over faint shapes on violet. The hours come from lib/policy (homeContent
 * PROMISE). The 10639:9591 frame's second tile (free reschedule) is not in the
 * confirmed frame.
 *
 * Props: `className` (Home's list places it).
 */

import Image from 'next/image';
import clsx from 'clsx';
import { PROMISE } from './homeContent';
import s from './PromiseCard.module.css';

const ART = '/design/home5';

/** Figma's 3D rupee coin with its refund arrow (10712:15077), 68.6 x 57.5. */
function Coin() {
  return (
    <Image className={s.coin} src={`${ART}/promise-coin.webp`} alt="" width={69} height={57}
      style={{ width: 68.62, height: 57.466 }} aria-hidden="true" />
  );
}

export default function PromiseCard({ className }) {
  return (
    <div className={clsx(s.wrap, className)} data-home-promise="">
      <div className={s.card}>
        <Image
          className={s.shapes}
          src={`${ART}/promise-shapes.svg`}
          alt=""
          width={1643}
          height={441}
          style={{ width: 1642.58, height: 441.07 }}
          unoptimized
          aria-hidden="true"
        />
        <Coin />
        <p className={s.text}>
          <span className={s.title}>{PROMISE.title}</span>
          <span className={s.note}>{PROMISE.note}</span>
        </p>
      </div>
    </div>
  );
}
