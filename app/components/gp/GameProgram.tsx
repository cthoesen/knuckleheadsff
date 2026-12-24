import React from 'react';
import { Pridi, Public_Sans } from 'next/font/google';

const pridi = Pridi({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-pridi', display: 'swap' });
const publicSans = Public_Sans({ subsets: ['latin'], variable: '--font-public-sans', display: 'swap' });

/**
 * Opts a page into the Game Program design system (app/game-program.css).
 * Put it in a route's layout.tsx. Tools and league hubs are dark; the homepage
 * is light.
 */
export function GameProgram({ theme = 'dark', children }: { theme?: 'light' | 'dark'; children: React.ReactNode }) {
  return (
    <div className={`gp ${theme === 'dark' ? 'dark ' : ''}${pridi.variable} ${publicSans.variable} min-h-dvh`}>
      {children}
    </div>
  );
}
