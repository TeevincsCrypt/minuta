"use client";
import { Download } from "lucide-react";

/** Opens the browser's print dialog, where the whitepaper can be saved as a PDF. */
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink-2 hover:text-ink"
    >
      <Download className="size-3.5" /> PDF
    </button>
  );
}
