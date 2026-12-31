import AccountFrame from '../AccountFrame';

// Personal details: the page draws its own back bar, the wide shell.
export default function PersonalDetailsFrame({ children }) {
  return <AccountFrame wide>{children}</AccountFrame>;
}
