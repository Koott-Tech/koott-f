/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Accordion, AccordionItem } from '../Accordion';
import { Checkbox } from '../Checkbox';
import { OptionCard, OptionGroup } from '../OptionCard';
import { Radio, RadioGroup } from '../Radio';
import { Switch } from '../Switch';

// Story 1.4: Checkbox, Radio, Switch, OptionCard / OptionGroup and Accordion.

describe('Checkbox, Radio, Switch', () => {
  test('toggle and report, with errors linked', async () => {
    const onCheck = jest.fn();
    const onSwitch = jest.fn();
    render(
      <>
        <Checkbox onChange={onCheck} errorMessage="Please agree to continue.">I agree</Checkbox>
        <RadioGroup label="Session type" defaultValue="video">
          <Radio value="video">Video</Radio>
          <Radio value="audio">Audio</Radio>
        </RadioGroup>
        <Switch onChange={onSwitch}>Reminders</Switch>
      </>,
    );
    const box = screen.getByRole('checkbox', { name: 'I agree' });
    await userEvent.click(box);
    expect(onCheck).toHaveBeenCalledWith(true);
    const errorId = screen.getByText('Please agree to continue.').closest('[id]').id;
    expect(box.getAttribute('aria-describedby')).toContain(errorId);

    const video = screen.getByRole('radio', { name: 'Video' });
    video.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: 'Audio' })).toBeChecked();

    await userEvent.click(screen.getByRole('switch', { name: 'Reminders' }));
    expect(onSwitch).toHaveBeenCalledWith(true);
  });
});

describe('OptionCard', () => {
  test('selected shows the ring state and a check; full is disabled and says "Full"', async () => {
    const onChange = jest.fn();
    render(
      <OptionGroup label="Day" layout="days" defaultValue="sat" onChange={onChange}>
        <OptionCard value="fri" title="11" description="Fri" />
        <OptionCard value="sat" title="12" description="Sat" />
        <OptionCard value="sun" title="13" description="Sun" full />
      </OptionGroup>,
    );
    const sat = screen.getByRole('radio', { name: /12/ });
    expect(sat).toBeChecked();
    const satCard = sat.closest('label');
    expect(satCard).toHaveAttribute('data-selected', 'true');
    expect(satCard.querySelector('[data-icon="check"]')).not.toBeNull();
    expect(screen.getByRole('radio', { name: /11/ }).closest('label').querySelector('[data-icon="check"]')).toBeNull();

    const sun = screen.getByRole('radio', { name: /13/ });
    expect(sun).toBeDisabled();
    expect(within(sun.closest('label')).getByText('Full')).toBeInTheDocument();
    await userEvent.click(sun.closest('label'));
    expect(onChange).not.toHaveBeenCalled();

    // Arrow keys move the choice and skip the full day.
    sat.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith('fri');
  });
});

describe('Accordion', () => {
  function Faq() {
    return (
      <Accordion>
        <AccordionItem id="a" question="How long is a session?">Fifty minutes.</AccordionItem>
        <AccordionItem id="b" question="Is it private?">Yes.</AccordionItem>
        <AccordionItem id="c" question="Can I change my time?">Up to 24 hours before.</AccordionItem>
      </Accordion>
    );
  }

  test('several rows stay open at once', async () => {
    render(<Faq />);
    const a = screen.getByRole('button', { name: 'How long is a session?' });
    const b = screen.getByRole('button', { name: 'Is it private?' });
    await userEvent.click(a);
    await userEvent.click(b);
    expect(a).toHaveAttribute('aria-expanded', 'true');
    expect(b).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Fifty minutes.')).toBeVisible();
    expect(screen.getByText('Yes.')).toBeVisible();
    expect(a.closest('[data-expanded]')).not.toBeNull();
  });

  test('Enter and Space open and close a row; questions sit in headings', async () => {
    render(<Faq />);
    const c = screen.getByRole('button', { name: 'Can I change my time?' });
    expect(screen.getByRole('heading', { level: 3, name: 'Can I change my time?' })).toBeInTheDocument();
    c.focus();
    await userEvent.keyboard('{Enter}');
    expect(c).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard(' ');
    expect(c).toHaveAttribute('aria-expanded', 'false');
  });
});
