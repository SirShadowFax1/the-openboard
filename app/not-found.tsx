import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Footer from "@/components/Footer";
import { button } from "@/lib/ui";

export const metadata: Metadata = {
  title: "Page not found · The OpenBoard",
};

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col">
      <div className="relative flex flex-1 flex-col justify-center">
        <div className="checker-field pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative mx-auto w-full max-w-[84rem] px-5 py-24 lg:px-8">
          <p className="label text-signal">404</p>
          <h1 className="mt-4 max-w-2xl text-[clamp(2.5rem,6vw,4.75rem)] font-semibold leading-[0.98] tracking-[-0.045em] text-balance text-fg">
            This square is empty
          </h1>
          <p className="mt-4 max-w-md text-[1.0625rem] leading-relaxed text-fg-2">
            The page you asked for doesn&rsquo;t exist, or the game it showed has been removed.
          </p>
          <div className="mt-8 flex flex-wrap gap-2.5">
            <Link href="/" className={button({ size: "lg" })}>
              Back to home <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
            </Link>
            <Link href="/play" className={button({ variant: "secondary", size: "lg" })}>
              Find a game
            </Link>
          </div>
        </div>
      </div>
      <Footer />
    </main>
  );
}
