import React from 'react';

/** Sets a page's theme. Tools and league hubs are dark; the homepage is light. */
export function GameProgram({ theme = 'dark', children }: { theme?: 'light' | 'dark'; children: React.ReactNode }) {
  return <div className={`${theme === 'dark' ? 'dark ' : ''}min-h-dvh`}>{children}</div>;
}
