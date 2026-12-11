import AccountFrame from '../AccountFrame';

// Reports (story 2.1, requirement 12): PageShell's BackBar below 768, back to Account.
export default function ReportsFrame({ children }) {
  return <AccountFrame backBar={{ title: 'Reports', backHref: '/profile' }}>{children}</AccountFrame>;
}
