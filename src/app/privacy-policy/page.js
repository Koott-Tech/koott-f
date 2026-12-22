import { LegalLayout } from '@/components/templates/LegalLayout';
import { PRIVACY_POLICY } from '@/data/legal/privacyPolicy';

/**
 * The privacy policy (/privacy-policy), on LegalLayout in the reading column (story 6.1).
 * The words are in data/legal/privacyPolicy.js, as the page has shown them; the metadata
 * is live koott.in's, unchanged.
 */

export const metadata = {
    title: { absolute: "Privacy Policy | Koott Wellness PVT. LTD." },
    description: "Confidentiality assured at Koott Wellness. Discover how your online therapy sessions stay private. Explore data practices for peace of mind.",
    alternates: { canonical: "https://www.koott.in/privacy-policy" },
    openGraph: {
        title: "Privacy Policy | Koott Wellness PVT. LTD.",
        description: "Confidentiality assured at Koott Wellness. Discover how your online therapy sessions stay private. Explore data practices for peace of mind.",
        type: "website",
        url: "https://www.koott.in/privacy-policy",
        siteName: "Koott",
        images: [
            { url: "https://www.koott.in/og-image.jpg", width: 1200, height: 630, alt: "Koott logo" },
        ],
    },
    twitter: {
        card: "summary_large_image",
        title: "Privacy Policy | Koott Wellness PVT. LTD.",
        description: "Confidentiality assured at Koott Wellness. Discover how your online therapy sessions stay private. Explore data practices for peace of mind.",
        images: ["https://www.koott.in/og-image.jpg"],
    },
};

export const dynamic = 'force-static';

export default function PrivacyPolicyPage() {
    return <LegalLayout page={PRIVACY_POLICY} />;
}
