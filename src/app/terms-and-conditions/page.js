import { LegalLayout } from '@/components/templates/LegalLayout';
import { TERMS_AND_CONDITIONS } from '@/data/legal/termsAndConditions';

/**
 * The terms and conditions of service (/terms-and-conditions), on LegalLayout in the reading column (story 6.1).
 * The words are in data/legal/termsAndConditions.js, as the page has shown them; the metadata
 * is live koott.in's, unchanged.
 */

export const metadata = {
    title: { absolute: "Terms & Conditions | Koott Wellness PVT. LTD." },
    description: "Koott Wellness PVT. LTD.'s Terms & Conditions outline expectations for users of their platform, including confidentiality, appointment scheduling, and limitations of liability.",
    alternates: { canonical: "https://www.koott.in/terms-and-conditions" },
    openGraph: {
        title: "Terms & Conditions | Koott Wellness PVT. LTD.",
        description: "Koott Wellness PVT. LTD.'s Terms & Conditions outline expectations for users of their platform, including confidentiality, appointment scheduling, and limitations of liability.",
        type: "website",
        url: "https://www.koott.in/terms-and-conditions",
        siteName: "Koott",
        images: [
            { url: "https://www.koott.in/og-image.jpg", width: 1200, height: 630, alt: "Koott logo" },
        ],
    },
    twitter: {
        card: "summary_large_image",
        title: "Terms & Conditions | Koott Wellness PVT. LTD.",
        description: "Koott Wellness PVT. LTD.'s Terms & Conditions outline expectations for users of their platform, including confidentiality, appointment scheduling, and limitations of liability.",
        images: ["https://www.koott.in/og-image.jpg"],
    },
};

export const dynamic = 'force-static';

export default function TermsAndConditionsPage() {
    return <LegalLayout page={TERMS_AND_CONDITIONS} />;
}
