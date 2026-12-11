import AccountFrame from '../AccountFrame';

// Receipts (story 2.1, requirement 12): PageShell's BackBar below 768, back to Account.
export default function ReceiptsFrame({ children }) {
  return <AccountFrame backBar={{ title: 'Receipts', backHref: '/profile' }}>{children}</AccountFrame>;
}
