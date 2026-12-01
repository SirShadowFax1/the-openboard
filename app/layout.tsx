import type { Metadata, Viewport } from "next";
import { Instrument_Sans, JetBrains_Mono } from "next/font/google";
import { HeraldryDefs } from "@/components/Heraldry";
import NavBar from "@/components/NavBar";
import LiveProvider from "@/components/live/LiveProvider";
import { getSession } from "@/lib/profile";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const sans = Instrument_Sans({
  variable: "--font-instrument-sans",
  subsets: ["latin"],
});

const mono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

const DESCRIPTION = "Rated online chess with server-side clocks, instant Elo and eight titles to earn.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  applicationName: "The OpenBoard",
  title: "The OpenBoard",
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "The OpenBoard",
    title: "The OpenBoard",
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "The OpenBoard",
    description: DESCRIPTION,
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0c0e",
  colorScheme: "dark",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const session = await getSession();
  const profile = session?.profile ?? null;
  const me = profile ? { id: profile.id, username: profile.username, rating: profile.rating } : null;

  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <HeraldryDefs />
        {/* Keyed by player, so signing in or out starts the live state afresh. */}
        <LiveProvider key={me?.id ?? "guest"} me={me}>
          <NavBar />
          {children}
        </LiveProvider>
      </body>
    </html>
  );
}
