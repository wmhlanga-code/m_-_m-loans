"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-md rounded-xl border border-red-200 bg-white p-6 text-center">
      <h1 className="text-lg font-semibold">Something went wrong</h1>
      <p className="mt-1 text-sm text-muted">
        The page could not load. Check your connection and try again.
        {error.digest && <span className="mt-2 block text-xs">Reference: {error.digest}</span>}
      </p>
      <div className="mt-4 flex justify-center gap-2">
        <button type="button" onClick={reset} className={buttonClass.primary}>Try again</button>
        <Link href="/" className={buttonClass.secondary}>Dashboard</Link>
      </div>
    </div>
  );
}
