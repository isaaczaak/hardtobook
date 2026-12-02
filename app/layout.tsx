import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const SITE_TITLE = "hard to book 🥀 — NYC reservation mission control";
const SITE_DESCRIPTION =
  "Live drop countdowns, tonight's walk-in playbook, and exactly when to set your alarm for NYC's hardest reservations.";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.hardtobook.xyz"),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: "/",
    siteName: "hard to book",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased bg-ink text-paper">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
