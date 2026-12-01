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
        <div
          className="checker-field pointer-events-none absolute inset-0"
          aria-hidden="true"
        />
        <div className="relative mx-auto grid w-full max-w-[84rem] items-center gap-12 px-5 py-24 lg:grid-cols-[minmax(0,1fr)_auto] lg:px-8">
          <div>
            <p className="label text-signal">404</p>
            <h1 className="mt-4 max-w-2xl text-[clamp(2.5rem,6vw,4.75rem)] font-semibold leading-[0.98] tracking-[-0.045em] text-balance text-fg">
              This square is empty
            </h1>
            <p className="mt-4 max-w-md text-[1.0625rem] leading-relaxed text-fg-2">
              The page you asked for doesn&rsquo;t exist, or the game it showed
              has been removed.
            </p>
            <div className="mt-8 flex flex-wrap gap-2.5">
              <Link href="/" className={button({ size: "lg" })}>
                Back to home{" "}
                <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
              </Link>
              <Link
                href="/play"
                className={button({ variant: "secondary", size: "lg" })}
              >
                Find a game
              </Link>
            </div>
          </div>
          <div className="relative hidden lg:block" aria-hidden="true">
            <div className="grid h-[22rem] w-[22rem] grid-cols-8 overflow-hidden rounded-2xl border border-line-strong shadow-[0_30px_60px_-30px_rgb(0_0_0/0.8)]">
              {Array.from({ length: 64 }, (_, i) => {
                const row = Math.floor(i / 8);
                const col = i % 8;
                const dark = (row + col) % 2 === 1;
                const target = row === 3 && col === 4;
                return (
                  <span
                    key={i}
                    className={
                      target ? "bg-signal/80" : dark ? "bg-raised" : "bg-panel"
                    }
                  />
                );
              })}
            </div>
            <p className="label mt-4 text-fg-3">e5 · no piece here</p>
          </div>
        </div>
      </div>
      <Footer />
    </main>
  );
}
