import { shownValue } from './ownProfile';

/** One field of a therapist's profile as it reads: a picture, the audio, a link or text. */
export default function ChangeValue({ field, value, tags, label }) {
  const shown = shownValue(field, value, tags);
  if (!shown) return <span className="text-body-regular text-text-secondary">Empty</span>;
  if (shown.image) return <img src={shown.image} alt={label} className="size-32 rounded-lg border border-border-button-default object-cover" />;
  if (shown.audio) return <audio controls preload="none" src={shown.audio} aria-label={label} className="h-10 max-w-full" />;
  if (shown.link) {
    return <a href={shown.link} target="_blank" rel="noopener noreferrer" className="break-all text-body-regular text-text-primary underline">{shown.link}</a>;
  }
  return <p className="whitespace-pre-line break-words text-body-regular text-text-primary">{shown.lines.join('\n')}</p>;
}
