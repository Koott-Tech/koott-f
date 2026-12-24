import AdsPage from './AdsPage';

// A server component on purpose: Next hands a page that is a client component the query of whoever
// it is drawn for, and writes it into the copy it keeps for everybody (lib/cleanPages).
export default function Page() {
  return <AdsPage />;
}
