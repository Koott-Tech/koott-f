'use client';

import { useState } from 'react';
import { Accordion, AccordionItem } from '@/components/primitives/Accordion';
import { Button } from '@/components/primitives/Button';
import { Checkbox } from '@/components/primitives/Checkbox';
import { useFormErrors } from '@/components/primitives/Field';
import { Input } from '@/components/primitives/Input';
import { OptionCard, OptionGroup } from '@/components/primitives/OptionCard';
import { OtpField } from '@/components/primitives/OtpField';
import { PhoneField, digitsFor } from '@/components/primitives/PhoneField';
import { Radio, RadioGroup } from '@/components/primitives/Radio';
import { Select } from '@/components/primitives/Select';
import { Sheet, SheetTrigger } from '@/components/primitives/Sheet';
import { Switch } from '@/components/primitives/Switch';
import { TextArea } from '@/components/primitives/TextArea';
import { showToast } from '@/components/primitives/Toast';
import { CANCELLATION_RULE } from '@/lib/policy';
import { Labelled, Section } from './KitLayout';
import styles from './kit.module.css';

// Story 1.4: the form, sheet and accordion half of the kit. Every form part in
// rest, focus, filled, error and disabled; a sample form for the error
// pattern; a sample sheet that opens a second one (EX-5); a four-question FAQ.

const STATES = ['rest', 'focus', 'filled', 'error', 'disabled'];
const LANGUAGES = [
  { id: 'ml', label: 'Malayalam' },
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'Hindi' },
  { id: 'ta', label: 'Tamil' },
  { id: 'ar', label: 'Arabic' },
];
const PHONE_ERROR = 'Enter a 10-digit mobile number.';

/** One part in its five states, each captioned. */
function States({ testId, render }) {
  return (
    <div className={styles.fieldGrid} data-testid={testId}>
      {STATES.map((state) => (
        <div key={state} className={styles.fieldCell} data-state={state}>
          <span className={styles.cap}>{state}</span>
          {render(state)}
        </div>
      ))}
    </div>
  );
}

const stateProps = (state, filled, error) => ({
  ...(state === 'focus' ? { previewState: 'focus' } : {}),
  ...(state === 'filled' || state === 'error' || state === 'disabled' ? filled : {}),
  ...(state === 'error' ? { errorMessage: error } : {}),
  ...(state === 'disabled' ? { isDisabled: true } : {}),
});

/** The sample form: Continue stays enabled; a tap shows the errors and focuses the first. */
function SampleForm() {
  const form = useFormErrors();
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('+91');
  const [note, setNote] = useState('');
  const submit = (event) => {
    event.preventDefault();
    const ok = form.check({ phone: phone.length === digitsFor(country) ? null : PHONE_ERROR });
    if (ok) showToast('Code sent', { icon: 'check-circle' });
  };
  return (
    <form noValidate onSubmit={submit} className={styles.form} data-testid="sample-form" aria-label="Sample form">
      <PhoneField
        {...form.field('phone')}
        value={phone}
        onChange={(digits) => {
          setPhone(digits);
          form.clear('phone');
        }}
        country={country}
        onCountryChange={setCountry}
      />
      <TextArea label="Anything you'd like us to know? (optional)" value={note} onChange={setNote} rows={3} />
      <Button type="submit" size="lg" fullWidth>Continue</Button>
    </form>
  );
}

/** The sample sheet, and a second sheet opened from inside it (they are siblings: EX-5). */
function SheetDemo() {
  const [second, setSecond] = useState(false);
  const [phone, setPhone] = useState('');
  return (
    <div className={styles.row}>
      <SheetTrigger>
        <Button kind="secondary" size="lg" data-testid="open-sheet">Open the sheet</Button>
        <Sheet title="Log in to book" description="We'll send a code to your phone.">
          <PhoneField value={phone} onChange={setPhone} />
          <Button size="lg" fullWidth>Continue</Button>
          <Button kind="quiet" size="lg" fullWidth onPress={() => setSecond(true)}>Open a second sheet</Button>
        </Sheet>
      </SheetTrigger>
      <Sheet title="Move your session" description="Pick a new day." isOpen={second} onOpenChange={setSecond}>
        <OptionGroup label="Day" layout="days" defaultValue="sat">
          <OptionCard value="fri" title="11" description="Fri" />
          <OptionCard value="sat" title="12" description="Sat" />
          <OptionCard value="sun" title="13" description="Sun" full />
          <OptionCard value="mon" title="14" description="Mon" />
        </OptionGroup>
        <Button size="lg" fullWidth onPress={() => setSecond(false)}>Move session</Button>
      </Sheet>
    </div>
  );
}

export function FormsKit() {
  return (
    <>
      <Section id="input" title="Input" note="Label always visible; text 16px so iOS does not zoom; the error sits under the field and is linked by aria-describedby.">
        <States
          testId="input-states"
          render={(state) => (
            <Input label="Your name" placeholder="Asha Menon" autoComplete="name" {...stateProps(state, { defaultValue: 'Asha Menon' }, 'Enter your name.')} />
          )}
        />
      </Section>

      <Section id="text-area" title="TextArea">
        <States
          testId="text-area-states"
          render={(state) => (
            <TextArea label="Anything you'd like us to know?" placeholder="A line or two is enough." {...stateProps(state, { defaultValue: 'I would like an evening session.' }, 'Keep it under 500 characters.')} />
          )}
        />
      </Section>

      <Section id="otp-field" title="OtpField" note="Six boxes. Pasting the code fills all six; typing moves forward; Backspace in an empty box moves back. The first box has autocomplete one-time-code.">
        <States
          testId="otp-states"
          render={(state) => (
            <OtpField label="6-digit code" {...stateProps(state, { defaultValue: '482913' }, "That code didn't work. Check it and try again.")} />
          )}
        />
      </Section>

      <Section id="phone-field" title="PhoneField" note="+91 is preset; the number field opens the phone keypad.">
        <States
          testId="phone-states"
          render={(state) => <PhoneField {...stateProps(state, { defaultValue: '9876543210' }, PHONE_ERROR)} />}
        />
      </Section>

      <Section id="select" title="Select" note="A sheet list on phones, a popover from 600; arrow keys move, Enter chooses.">
        <States
          testId="select-states"
          render={(state) => (
            <Select
              label="Preferred language"
              items={LANGUAGES}
              {...stateProps(state, { defaultSelectedKey: 'ml' }, 'Choose a language.')}
            />
          )}
        />
      </Section>

      <Section id="checkbox" title="Checkbox, Radio and Switch" note="20px controls in a row at least 44 tall. Radios are one Tab stop; arrow keys move.">
        <Labelled label="Checkbox">
          <Checkbox>Rest</Checkbox>
          <Checkbox previewState="focus">Focus</Checkbox>
          <Checkbox defaultSelected>Checked</Checkbox>
          <Checkbox errorMessage="Please agree to continue.">Error</Checkbox>
          <Checkbox isDisabled>Disabled</Checkbox>
          <Checkbox isDisabled defaultSelected>Disabled, checked</Checkbox>
        </Labelled>
        <div className={styles.fieldGrid}>
          <RadioGroup label="Session type (rest)">
            <Radio value="video">Video</Radio>
            <Radio value="audio">Audio</Radio>
          </RadioGroup>
          <RadioGroup label="Session type (focus)">
            <Radio value="video" previewState="focus">Video</Radio>
            <Radio value="audio">Audio</Radio>
          </RadioGroup>
          <RadioGroup label="Session type (chosen)" defaultValue="video">
            <Radio value="video">Video</Radio>
            <Radio value="audio">Audio</Radio>
          </RadioGroup>
          <RadioGroup label="Session type (error)" errorMessage="Choose a session type.">
            <Radio value="video">Video</Radio>
            <Radio value="audio">Audio</Radio>
          </RadioGroup>
          <RadioGroup label="Session type (disabled)" defaultValue="audio" isDisabled>
            <Radio value="video">Video</Radio>
            <Radio value="audio">Audio</Radio>
          </RadioGroup>
        </div>
        <Labelled label="Switch">
          <Switch>Off</Switch>
          <Switch previewState="focus">Focus</Switch>
          <Switch defaultSelected>On</Switch>
          <Switch isInvalid>Error</Switch>
          <Switch isDisabled>Disabled</Switch>
        </Labelled>
      </Section>

      <Section id="option-card" title="OptionCard and OptionGroup" note="One Tab stop per group; arrow keys move. Selected: ring plus check and SemiBold (CX-2). Disabled days hang a Full pill.">
        <OptionGroup label="Session type" defaultValue="video" className={styles.narrow}>
          <OptionCard value="video" icon="video-recorder" title="Video" description="50 minutes, online" />
          <OptionCard value="audio" icon="headphones-01" title="Audio" description="50 minutes, by phone" />
          <OptionCard value="visit" icon="home-01" title="In person" description="Kozhikode" previewState="focus" />
          <OptionCard value="home" icon="message-circle-01" title="Chat" description="Not available" isDisabled />
        </OptionGroup>
        <OptionGroup label="Day" layout="days" defaultValue="sat" className={styles.narrow}>
          <OptionCard value="fri" title="11" description="Fri" />
          <OptionCard value="sat" title="12" description="Sat" />
          <OptionCard value="sun" title="13" description="Sun" full />
          <OptionCard value="mon" title="14" description="Mon" />
        </OptionGroup>
        <OptionGroup label="Time" layout="grid" className={styles.narrow} errorMessage="Pick a time.">
          <OptionCard value="1630" title="4:30 pm" description="IST" />
          <OptionCard value="1730" title="5:30 pm" description="IST" />
          <OptionCard value="1830" title="6:30 pm" description="IST" full />
          <OptionCard value="1900" title="7:00 pm" description="IST" />
        </OptionGroup>
      </Section>

      <Section id="sample-form" title="Sample form" note="Continue stays enabled. Tap it with the phone empty: the error shows under the field and focus moves there.">
        <SampleForm />
      </Section>

      <Section id="sheet" title="Sheet" note="A bottom sheet under 600, a centred 440 dialog from 600. Esc, the veil, the close button and dragging the grip close it; focus goes back. Opening the second sheet closes the first.">
        <SheetDemo />
      </Section>

      <Section id="accordion" title="Accordion" note="Several rows can be open. Enter and Space open and close a row; the chevron turns.">
        <Accordion className={styles.narrow} data-testid="faq">
          <AccordionItem id="length" question="How long is a session?">
            <p>Fifty minutes, online or in person.</p>
          </AccordionItem>
          <AccordionItem id="cancel" question="Can I cancel a session?">
            <p>{CANCELLATION_RULE}</p>
          </AccordionItem>
          <AccordionItem id="languages" question="Which languages can I talk in?">
            <p>Each therapist&rsquo;s profile lists the languages they speak.</p>
          </AccordionItem>
          <AccordionItem id="video" question="What do I need for a video session?">
            <p>A phone or laptop with a camera, and a quiet place to talk.</p>
          </AccordionItem>
        </Accordion>
      </Section>
    </>
  );
}

export default FormsKit;
