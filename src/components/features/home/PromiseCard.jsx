/**
 * The refund promise (D2.4; Figma 10699:13192 in the confirmed Home frame
 * 10699:12890), the tile Figma puts between the 3rd and 4th therapist card:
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

/** Figma's coin art (10699:13232): four pieces inside a 55.7 x 44.6 box. */
function Coin() {
  return (
    <span className={s.coin} aria-hidden="true">
      <Image className={s.coinA} src={`${ART}/coin-a.svg`} alt="" width={40} height={43} style={{ width: 39.804, height: 42.515 }} unoptimized />
      <Image className={s.coinB} src={`${ART}/coin-b.svg`} alt="" width={8} height={8} style={{ width: 7.658, height: 8.194 }} unoptimized />
      <Image className={s.coinC} src={`${ART}/coin-c.svg`} alt="" width={6} height={6} style={{ width: 5.559, height: 5.99 }} unoptimized />
      <Image className={s.coinD} src={`${ART}/coin-d.svg`} alt="" width={5} height={5} style={{ width: 4.725, height: 5.092 }} unoptimized />
    </span>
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
