"use client";

import { useEffect } from "react";
import { Notice } from "./ui";

/**
 * A one-time confirmation shown after a redirect. It removes its query
 * parameter straight away so it never shows again after later changes.
 */
export function Flash({ message, params }: { message: string; params: string[] }) {
  useEffect(() => {
    const url = new URL(window.location.href);
    let changed = false;
    for (const p of params) {
      if (url.searchParams.has(p)) {
        url.searchParams.delete(p);
        changed = true;
      }
    }
    if (changed) window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, [params.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mb-4">
      <Notice>{message}</Notice>
    </div>
  );
}
