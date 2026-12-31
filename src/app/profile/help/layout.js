import AccountFrame from '../AccountFrame';

// Help and care team: the page draws its own back bar.
export default function HelpFrame({ children }) {
  return <AccountFrame wide>{children}</AccountFrame>;
}
