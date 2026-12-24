import React from 'react';
import { LEAGUES } from '../../../lib/leagues';

/** Dark ink footer, the same in light and dark pages. */
export function SiteFooter() {
  return (
    <footer className="dark border-t-[5px] border-vermilion bg-bar pb-24 text-bar-foreground md:pb-0">
      <div className="mx-auto flex max-w-page flex-col gap-8 px-4 py-10 md:flex-row md:items-center md:justify-between md:px-8">
        <div className="flex items-center gap-4">
          <img src="/images/brand/logos/kff-logo-one-dark.svg" alt="" width={54} height={64} className="h-16 w-auto" />
          <div>
            <p className="heading-5">Knuckleheads Fantasy Football</p>
            <p className="mt-1 text-[0.9375rem] text-text-secondary">Run by the commissioner, powered by spite.</p>
          </div>
        </div>
        <nav aria-label="Leagues">
          <ul className="flex flex-wrap gap-x-6">
            {LEAGUES.map((l) => (
              <li key={l.code}>
                <a href={`/${l.code}`} className="inline-flex h-11 items-center font-bold text-link hover:text-link-hover hover:underline hover:underline-offset-4">
                  <abbr title={l.name} className="no-underline">{l.code.toUpperCase()}</abbr>
                </a>
              </li>
            ))}
            <li><a href="/gallery" className="inline-flex h-11 items-center font-bold text-link hover:text-link-hover hover:underline hover:underline-offset-4">Wall of Fame</a></li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
