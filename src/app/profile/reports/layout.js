import AccountFrame from '../AccountFrame';

// Reports and prescription: the page draws its own back bar, the wide shell.
export default function ReportsFrame({ children }) {
  return <AccountFrame wide>{children}</AccountFrame>;
}
