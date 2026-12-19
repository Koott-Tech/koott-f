import { PageShell } from '@/components/site/PageShell';

export const metadata = {
  title: { absolute: "Find Malayali Psychologists Online | Koott" },
  description:
    "Browse licensed Malayali psychologists at Koott. Compare experience, specialties and pricing to find the right therapist for you.",
  openGraph: {
    title: "Find Malayali Psychologists Online | Koott",
    description:
      "Browse licensed Malayali psychologists at Koott. Compare experience, specialties and pricing to find the right therapist for you.",
    type: "website",
    url: "https://www.koott.in/online-child-psychologist",
    images: [
      {
        url: "https://www.koott.in/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Koott logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Find Malayali Psychologists Online | Koott",
    description:
      "Browse licensed Malayali psychologists at Koott. Compare experience, specialties and pricing to find the right therapist for you.",
    images: ["https://www.koott.in/og-image.jpg"],
  },
  alternates: {
    canonical: "https://www.koott.in/online-child-psychologist",
  },
};

// The site frame (story 2.1): the solid header, the footer and the WhatsApp button.
export default function OnlineChildPsychologistLayout({ children }) {
  return <PageShell>{children}</PageShell>;
}
