import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
import { getSiteUrl } from "@/lib/site-url";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "AI Roast Battle",
  title: {
    default: "AI Roast Battle — Get Roasted. Talk Trash. Climb Ranks.",
    template: "%s | AI Roast Battle",
  },
  description:
    "A dark-mode-only social entertainment arena for savage AI roasts, 1v1 and group roast battles, Roast Roulette, community voting, and seasonal leaderboards.",
  keywords: [
    "AI roast battle",
    "roast generator",
    "comedy arena",
    "roast roulette",
    "group roast battle",
  ],
  openGraph: {
    type: "website",
    siteName: "AI Roast Battle",
    title: "AI Roast Battle — Get Roasted. Talk Trash. Climb Ranks.",
    description:
      "Generate savage AI burns, enter the public arena, battle in 1v1 or 4–8 player group roasts, and climb seasonal leaderboards.",
    url: siteUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Roast Battle — Get Roasted. Talk Trash. Climb Ranks.",
    description:
      "A dark-mode-only social entertainment arena for AI roasts, battles, and seasonal leaderboards.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#09090b",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`dark ${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} h-full`}
    >
      <body className="min-h-full bg-background text-foreground antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
