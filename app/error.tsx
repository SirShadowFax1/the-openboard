"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { button } from "@/lib/ui";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex flex-1 flex-col justify-center">
      <div className="mx-auto w-full max-w-[84rem] px-5 py-24 lg:px-8">
        <p className="label text-danger">Error</p>
        <h1 className="mt-4 max-w-2xl text-[clamp(2.25rem,5.5vw,4rem)] font-semibold leading-[0.98] tracking-[-0.045em] text-balance text-fg">
          Something went wrong
        </h1>
        <p className="mt-4 max-w-md text-[1.0625rem] leading-relaxed text-fg-2">
          This page failed to load. Your games and rating are unaffected. Try again, or head back home.
        </p>
        {error.digest ? <p className="mt-3 font-mono text-xs text-fg-3">Reference {error.digest}</p> : null}
        <div className="mt-8 flex flex-wrap gap-2.5">
          <button type="button" onClick={() => retry()} className={button({ size: "lg" })}>
            <RotateCcw className="h-4 w-4" strokeWidth={2.2} /> Try again
          </button>
          <Link href="/" className={button({ variant: "secondary", size: "lg" })}>
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}
