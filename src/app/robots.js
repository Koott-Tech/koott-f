// Crawling stays blocked until launch. On the production deploy set
// NEXT_PUBLIC_ALLOW_INDEXING=true (the root layout reads the same flag for its
// robots meta tag).
const allowIndexing = process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true";

// The addresses no search engine has business in: staff, account, payment and test pages.
const PRIVATE = ["/admin", "/superadmin", "/finance", "/psychologist", "/profile", "/event-organizer", "/dev", "/api", "/operations", "/hr", "/staff", "/marketing", "/tasks", "/payment", "/staff-login", "/lp"];

export default function robots() {
  return {
    rules: allowIndexing
      ? [
          {
            userAgent: "*",
            allow: "/",
            disallow: PRIVATE,
            // What AI systems may do with the content: koott.in's own line, word for word.
            other: { "Content-Signal": "search=yes, ai-input=yes, ai-train=yes" },
          },
          // As koott.in has them (story 8.2). A bot with a block of its own reads no other, so
          // the two that are only slowed down get the private addresses again.
          { userAgent: "PetalBot", disallow: "/" },
          { userAgent: ["dotbot", "AhrefsBot"], allow: "/", disallow: PRIVATE, crawlDelay: 10 },
        ]
      : [
          {
            userAgent: "*",
            disallow: "/",
          },
        ],
    // While blocked, do not advertise any URLs.
    ...(allowIndexing ? { sitemap: "https://www.koott.in/sitemap.xml" } : {}),
  };
}
