import AccountFrame from '../AccountFrame';

// Packages (story 2.1, requirement 12): PageShell's BackBar below 768, back to Account.
export default function PackagesFrame({ children }) {
  return <AccountFrame backBar={{ title: 'Packages', backHref: '/profile' }}>{children}</AccountFrame>;
}
