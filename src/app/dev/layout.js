// Editor test pages (/dev/*). Each page asks ./gate itself whether it is open in this build, and
// answers 404 otherwise; a layout does not know which page it holds. __tests__/devPages.test.js
// finds a page that forgets to ask.
export default function DevLayout({ children }) {
  return children;
}
