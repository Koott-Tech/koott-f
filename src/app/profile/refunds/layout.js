import AccountFrame from '../AccountFrame';

// Refunds and Refund details (story 2.1, requirement 11): their own back bar below 768.
export default function RefundsFrame({ children }) {
  return <AccountFrame>{children}</AccountFrame>;
}
