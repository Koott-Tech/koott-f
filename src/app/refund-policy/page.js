import { LegalLayout } from '@/components/templates/LegalLayout';
import { REFUND_POLICY } from '@/data/legal/refundPolicy';

/**
 * The cancellation, refund and rescheduling policy (/refund-policy), on LegalLayout in the reading column (story 6.1).
 * The words are in data/legal/refundPolicy.js, as the page has shown them; the metadata
 * is live koott.in's, unchanged.
 */

export const metadata = {
    title: { absolute: "Refund Policy | Koott Wellness PVT. LTD." },
    description: "Koott Wellness: Get clear on refund options for online therapy sessions. Know cancellation deadlines and exceptions.",
    alternates: { canonical: "https://www.koott.in/refund-policy" },
    openGraph: {
        title: "Refund Policy | Koott Wellness PVT. LTD.",
        description: "Koott Wellness: Get clear on refund options for online therapy sessions. Know cancellation deadlines and exceptions.",
        type: "website",
        url: "https://www.koott.in/refund-policy",
        siteName: "Koott",
        images: [
            { url: "https://www.koott.in/logo.png", width: 1200, height: 630, alt: "Koott logo" },
        ],
    },
    twitter: {
        card: "summary_large_image",
        title: "Refund Policy | Koott Wellness PVT. LTD.",
        description: "Koott Wellness: Get clear on refund options for online therapy sessions. Know cancellation deadlines and exceptions.",
        images: ["https://www.koott.in/logo.png"],
    },
};

export const dynamic = 'force-static';

export default function RefundPolicyPage() {
    return <LegalLayout page={REFUND_POLICY} />;
}
