import AccountFrame from '../AccountFrame';

// Payments (story 2.1, requirement 11): its own back bar below 768.
export default function PaymentsFrame({ children }) {
  return <AccountFrame>{children}</AccountFrame>;
}
