'use client';

/**
 * The root layout itself threw (story 13.3). Next renders this in place of the root
 * layout, so it brings its own html, body and the site's stylesheet, and shows the
 * public Error state.
 */
import './globals.css';
import { SiteErrorScreen } from '@/components/errors/ErrorScreen';

export default function GlobalError(props) {
  return (
    <html lang="en">
      <body className="antialiased bg-gray-50">
        <title>Koott</title>
        <main>
          <SiteErrorScreen {...props} />
        </main>
      </body>
    </html>
  );
}
