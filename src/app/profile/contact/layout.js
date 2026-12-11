import AccountFrame from '../AccountFrame';

// The old contact tab: it moves on to Personal details at once (story 2.1).
export default function ContactFrame({ children }) {
  return <AccountFrame>{children}</AccountFrame>;
}
