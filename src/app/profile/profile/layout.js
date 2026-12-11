import AccountFrame from '../AccountFrame';

// Personal details (story 2.1, requirement 12): PageShell's BackBar below 768, back to Account.
export default function PersonalDetailsFrame({ children }) {
  return <AccountFrame backBar={{ title: 'Personal details', backHref: '/profile' }}>{children}</AccountFrame>;
}
