'use client';

import { useState } from 'react';
import { RiRefreshLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { loadBooking } from '../BookingDrawer';
import { ErrorText } from './fields';

/** Under the form's error, when somebody else changed the session meanwhile. onLoaded(session) */
export default function ReloadSession({ id, onLoaded }) {
  const [state, setState] = useState('');
  const reload = async () => {
    setState('loading');
    try {
      onLoaded(await loadBooking(id, true));
    } catch {
      setState('failed');
    }
  };
  return (
    <div className="flex flex-col items-start gap-1">
      <Button type="button" variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={reload} disabled={state === 'loading'}>
        Reload the session
      </Button>
      {state === 'failed' ? <ErrorText>The session could not be loaded. Please try again.</ErrorText> : null}
    </div>
  );
}
