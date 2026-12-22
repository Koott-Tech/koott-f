import { LegalLayout } from '@/components/templates/LegalLayout';
import { REFUND_POLICY } from '@/data/legal/refundPolicy';

/**
 * The cancellation, refund and rescheduling policy, at koott.in's own /refundpolicy with a
 * self canonical (decision U1, story D6.1; the old /refund-policy answers one 308 here), on
 * LegalLayout in the reading column (story 6.1).
 * The words are in data/legal/refundPolicy.js, as the page has shown them; the metadata
 * is live koott.in's, unchanged.
 */

export const metadata = {
    title: { absolute: "Refund Policy | Koott Wellness PVT. LTD." },
    description: "Koott Wellness: Get clear on refund options for online therapy sessions. Know cancellation deadlines and exceptions.",
    alternates: { canonical: "https://www.koott.in/refundpolicy" },
    openGraph: {
        title: "Refund Policy | Koott Wellness PVT. LTD.",
        description: "Koott Wellness: Get clear on refund options for online therapy sessions. Know cancellation deadlines and exceptions.",
        type: "website",
        url: "https://www.koott.in/refundpolicy",
        siteName: "Koott",
        images: [
            { url: "https://www.koott.in/og-image.jpg", width: 1200, height: 630, alt: "Koott logo" },
        ],
    },
    twitter: {
        card: "summary_large_image",
        title: "Refund Policy | Koott Wellness PVT. LTD.",
        description: "Koott Wellness: Get clear on refund options for online therapy sessions. Know cancellation deadlines and exceptions.",
        images: ["https://www.koott.in/og-image.jpg"],
    },
};

export const dynamic = 'force-static';

export default function RefundPolicyPage() {
    return <LegalLayout page={REFUND_POLICY} />;
}
