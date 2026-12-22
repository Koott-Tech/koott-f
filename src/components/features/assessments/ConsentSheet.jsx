'use client';

/** The whole informed consent, in production's words, over the page (story 5.1). */
import { Button } from '@/components/primitives/Button';
import { Sheet } from '@/components/primitives/Sheet';
import styles from './AssessmentFlow.module.css';

export function ConsentSheet({ consent, isOpen, onOpenChange }) {
  return (
    <Sheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={consent.title}
      description={consent.subtitle}
      footer={<Button size="lg" fullWidth onPress={() => onOpenChange(false)}>Close</Button>}
    >
      {/* Focusable, so the arrow keys can scroll it: it holds no control of its own. */}
      <div className={styles.document} role="region" aria-label={consent.title} tabIndex={0}>
        {consent.sections.map((s) => (
          <section key={s.n}>
            <h3>{s.n}. {s.heading}</h3>
            {s.paragraphs?.map((p, i) => <p key={i}>{p}</p>)}
            {s.bullets ? <ul>{s.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul> : null}
            {s.choice ? (
              <>
                <ul>{s.choice.options.map((o) => <li key={o.value}>{o.label}</li>)}</ul>
                <p><em>This one is your choice and is not part of agreeing to the assessment. We record it as “I do not agree to this use” unless you tell your psychologist otherwise.</em></p>
              </>
            ) : null}
            {s.declaration ? <p><b>{s.declaration}</b></p> : null}
          </section>
        ))}
        {consent.note ? <p className={styles.small}><b>Note:</b> {consent.note}</p> : null}
      </div>
    </Sheet>
  );
}
