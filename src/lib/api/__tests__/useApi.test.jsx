/** @jest-environment jsdom */
// The SWR hook (AD-8, story 1.2): one cache keyed by section + path + params;
// a second reader is served from it and refreshed in the background.
import { render, screen, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { read, apiKey } from '@/lib/api/read';
import { clearClientReads, useApi } from '@/lib/api/useApi';

function Reader({ fn, params, label }) {
  const { data, error } = useApi(fn, params);
  if (error) return <p>{label}: error {error.message}</p>;
  return <p>{label}: {data ? data.join(',') : 'loading'}</p>;
}

// Each test gets its own cache, so they don't see each other's answers.
const Fresh = ({ children, ...config }) => (
  <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 2000, ...config }}>{children}</SWRConfig>
);

describe('useApi', () => {
  it('keys the cache by section, path and params', () => {
    const fn = read('public', '/public/psychologists', async () => []);
    expect(apiKey(fn)).toEqual(['public', '/public/psychologists', null]);
    expect(apiKey(fn, { list: 'default' })).toEqual(['public', '/public/psychologists', { list: 'default' }]);
    expect(fn.section).toBe('public');
    expect(fn.path).toBe('/public/psychologists');
  });

  it('makes one call for two readers of the same data', async () => {
    const impl = jest.fn(async () => ['Meera', 'Arjun']);
    const fn = read('public', '/public/psychologists', impl);
    render(<Fresh><Reader fn={fn} label="home" /><Reader fn={fn} label="listing" /></Fresh>);
    expect(await screen.findByText('home: Meera,Arjun')).toBeTruthy();
    expect(screen.getByText('listing: Meera,Arjun')).toBeTruthy();
    expect(impl).toHaveBeenCalledTimes(1);
  });

  it('keeps one cache across screens: cached first, then the refresh', async () => {
    let n = 0;
    const impl = jest.fn(async () => (n++ === 0 ? ['first'] : ['second']));
    const fn = read('public', '/public/psychologists', impl);
    function App({ page }) {
      return page === 'home' ? <Reader key="home" fn={fn} label="home" /> : <Reader key="listing" fn={fn} label="listing" />;
    }
    const cache = new Map();
    const wrap = (page) => <SWRConfig value={{ provider: () => cache, dedupingInterval: 0 }}><App page={page} /></SWRConfig>;
    const view = render(wrap('home'));
    expect(await screen.findByText('home: first')).toBeTruthy();
    view.rerender(wrap('listing'));
    expect(screen.getByText('listing: first')).toBeTruthy(); // from the cache, no loading state
    await waitFor(() => expect(screen.getByText('listing: second')).toBeTruthy()); // refreshed behind it
    expect(impl).toHaveBeenCalledTimes(2);
  });

  it('does not fetch for a null read, and gives the ApiError on failure', async () => {
    const impl = jest.fn(async () => { throw Object.assign(new Error('We couldn’t load this.'), { status: 503 }); });
    const fn = read('client', '/clients/follow-up', impl);
    render(<Fresh><Reader fn={null} label="off" /><Reader fn={fn} label="on" /></Fresh>);
    expect(screen.getByText('off: loading')).toBeTruthy();
    expect(await screen.findByText('on: error We couldn’t load this.')).toBeTruthy();
    expect(impl).toHaveBeenCalledTimes(1);
  });

  // Story 5.1: log out forgets the signed-in client's reads (the default cache, as the
  // app uses it), and only those.
  it('clearClientReads drops the client reads and keeps the public ones', async () => {
    const mine = jest.fn(async () => ['receipt-1']);
    const everyone = jest.fn(async () => ['Meera']);
    const fnMine = read('client', '/clients/receipts', mine);
    const fnAll = read('public', '/public/psychologists', everyone);
    const first = render(<><Reader fn={fnMine} label="mine" /><Reader fn={fnAll} label="all" /></>);
    expect(await screen.findByText('mine: receipt-1')).toBeTruthy();
    expect(await screen.findByText('all: Meera')).toBeTruthy();
    first.unmount();
    await clearClientReads();
    mine.mockImplementation(() => new Promise(() => {})); // the next read never answers
    render(<><Reader fn={fnMine} label="mine" /><Reader fn={fnAll} label="all" /></>);
    expect(screen.getByText('mine: loading')).toBeTruthy(); // nothing kept from before
    expect(screen.getByText('all: Meera')).toBeTruthy(); // still cached
  });
});
