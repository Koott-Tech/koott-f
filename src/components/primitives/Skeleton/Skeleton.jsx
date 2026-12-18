import clsx from 'clsx';
import styles from './Skeleton.module.css';

export const SKELETON_SHAPES = ['line', 'block', 'circle', 'pill'];

/**
 * A grey placeholder in the shape of the content that is loading (story 1.3).
 * Never "Loading…" text. Hidden from screen readers; the surface around it says
 * it is busy (StateBlock does).
 *
 *   <Skeleton shape="line" width="60%" />
 *   <Skeleton shape="block" height={120} />    a card or picture
 *   <Skeleton shape="circle" size={44} />      an avatar
 */
export function Skeleton({ shape = 'line', width, height, size, className }) {
  const style = {};
  if (shape === 'circle') {
    style.width = size || 44;
    style.height = size || 44;
  } else {
    if (width !== undefined) style.width = width;
    if (height !== undefined) style.height = height;
  }
  return <span aria-hidden="true" className={clsx(styles.skeleton, 'km-pulse', styles[shape], className)} style={style} />;
}

export default Skeleton;
