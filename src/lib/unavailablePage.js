/**
 * The page src/proxy.js answers itself, with a 503, when koott-b cannot say whose therapist
 * a name is (story 2.4). Next cannot draw a page with that status, so it is whole here: the
 * staff gate's sentence and a Try again, laid out as the site's error screen
 * (components/errors/ErrorScreen). The stylesheet and its colours cannot be reached from here.
 * It says nothing of the address; "Try again" opens the same one, query and all.
 */
import { UNAVAILABLE_TEXT } from '@/lib/staffGate';

export const UNAVAILABLE_PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Koott</title>
<style>
body{margin:0;font:18px/28px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{box-sizing:border-box;min-height:100vh;max-width:28rem;margin:0 auto;padding:96px 16px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;text-align:center}
h1{margin:0;font:inherit}
a{display:inline-flex;align-items:center;min-height:48px;padding:0 24px;border-radius:9999px;border:1px solid;color:inherit;font-size:16px;font-weight:600;text-decoration:none}
</style>
</head>
<body>
<main>
<h1>${UNAVAILABLE_TEXT}</h1>
<a href="">Try again</a>
</main>
</body>
</html>
`;
