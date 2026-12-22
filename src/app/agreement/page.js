import { LegalLayout } from '@/components/templates/LegalLayout';
import { THERAPY_AGREEMENT } from '@/data/legal/therapyAgreement';

/**
 * The therapy agreement, at koott.in's own /agreement with a self canonical (decision U1,
 * story D6.1; the old /therapy-agreement answers one 308 here), on LegalLayout in the
 * reading column (story 6.1).
 * The words are in data/legal/therapyAgreement.js, as the page has shown them; the metadata
 * is live koott.in's, unchanged.
 */

export const metadata = {
    title: { absolute: "Therapy Agreement | Koott Wellness PVT. LTD." },
    description: "Understand our therapy agreement before booking your appointment with a Koott therapist. Learn about session fees, cancellation policies, and patient confidentiality",
    alternates: { canonical: "https://www.koott.in/agreement" },
    openGraph: {
        title: "Therapy Agreement | Koott Wellness PVT. LTD.",
        description: "Understand our therapy agreement before booking your appointment with a Koott therapist. Learn about session fees, cancellation policies, and patient confidentiality",
        type: "website",
        url: "https://www.koott.in/agreement",
        siteName: "Koott",
        images: [
            { url: "https://www.koott.in/og-image.jpg", width: 1200, height: 630, alt: "Koott logo" },
        ],
    },
    twitter: {
        card: "summary_large_image",
        title: "Therapy Agreement | Koott Wellness PVT. LTD.",
        description: "Understand our therapy agreement before booking your appointment with a Koott therapist. Learn about session fees, cancellation policies, and patient confidentiality",
        images: ["https://www.koott.in/og-image.jpg"],
    },
};

export const dynamic = 'force-static';

export default function TherapyAgreementPage() {
    return <LegalLayout page={THERAPY_AGREEMENT} />;
}
