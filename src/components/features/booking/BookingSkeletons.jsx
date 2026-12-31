import { Skeleton } from '@/components/primitives/Skeleton';
import s from './steps/FirstSteps.module.css';

/* Booking's kind and plan steps while they load (Figma 10901:7248). The time step's is
   composites/TimePicker's TimePickerSkeleton. */

const Bones = ({ label, height, count, title }) => (
  <div className={s.bones} role="status" aria-busy="true">
    <span className={s.sr}>{label}</span>
    {title ? <Skeleton shape="block" height={26} className={s.boneTitle} /> : null}
    {Array.from({ length: count }, (_, i) => <Skeleton key={i} shape="block" height={height} className={s.bone} />)}
  </div>
);

export const KindSkeleton = () => <Bones label="Loading booking" title count={2} height={80} />;
/** `title`: with a grey title too, while nothing is known yet. */
export const PlanSkeleton = ({ title = false }) => <Bones label="Loading the plans" title={title} count={3} height={77} />;
