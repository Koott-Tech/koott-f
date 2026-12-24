import Link from "next/link";
import { PageFrame } from "@/components/site/PageShell/PageFrame";
import { PublishedFooter } from "@/components/site/SiteFooter/PublishedFooter";
import styles from "./not-found.module.css";

export const metadata = {
  title: "Page Not Found - Koott",
};

// Wears the site frame itself (story 2.1): an unknown address, or a notFound()
// from any segment, replaces that segment's layout, so its PageShell is gone.
//
// Nothing here may read koott-b on the server. Next builds this page into every page of the
// site, so a read here gives each of them its lifetime: until December 2026 the footer's 300
// seconds had every staff page drawn again and again, each time with the address of the visitor
// who caused it, which the next ones were then sent (e2e/journeys/private-pages.journey.mjs).
export default function NotFound() {
  return (
    <PageFrame footerSlot={<PublishedFooter />}>
      <div className={`${styles.root} min-h-screen flex flex-col items-center justify-center px-4`}>
        <div className="max-w-md text-center">
          <h1 className="text-5xl font-bold mb-4" style={{ color: '#025545' }}>404</h1>
          <h2 className="text-2xl font-semibold mb-2" style={{ color: '#025545' }}>Page not found</h2>
          <p className="text-gray-600 mb-6">
            Oops! We couldn&apos;t find the page you were looking for. It might have been moved or deleted.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center w-full py-3 px-4 text-base font-semibold text-white rounded-lg transition-colors duration-200 bg-[#025545] hover:bg-[#012f23]"
          >
            Go back home
          </Link>
        </div>
      </div>
    </PageFrame>
  );
}


