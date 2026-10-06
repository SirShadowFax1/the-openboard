import type { Metadata } from "next";
import { Instrument_Sans, JetBrains_Mono } from "next/font/google";
import { HeraldryDefs } from "@/components/Heraldry";
import NavBar from "@/components/NavBar";
import LiveProvider from "@/components/live/LiveProvider";
import { getSession } from "@/lib/profile";
import "./globals.css";

const sans = Instrument_Sans({
  variable: "--font-instrument-sans",
  subsets: ["latin"],
});

const mono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "The OpenBoard",
  description: "A chess club for rated games, live clocks, and a court of titles earned at the board.",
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
