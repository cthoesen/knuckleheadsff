import React from 'react';

/**
 * The stitched olive patch. Only for league hub headers and the homepage
 * league cards (DESIGN.md, Shapes).
 */
export function StitchedPatch({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className="h-full border-4 border-ink-line bg-patch p-2 text-patch-foreground">
      <div className={`h-full border-2 border-dashed border-patch-stitch ${className}`}>{children}</div>
    </div>
  );
}
