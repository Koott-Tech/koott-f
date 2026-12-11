import AccountFrame from '../AccountFrame';

// My sessions and Session details (story 2.1, requirement 11): their own back bar below 768, the wide shell.
export default function SessionsFrame({ children }) {
  return <AccountFrame wide>{children}</AccountFrame>;
}
