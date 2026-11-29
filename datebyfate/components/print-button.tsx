"use client";

/** Opens the browser's print dialog, where "Save as PDF" is a destination. */
export function PrintButton({ className = "btn-primary" }: { className?: string }) {
  return (
    <button type="button" className={`${className} no-print`} onClick={() => window.print()}>
      Save As PDF
    </button>
  );
}
