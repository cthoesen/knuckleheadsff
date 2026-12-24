'use client';

import React, { useEffect, useState } from 'react';
import { Shield, BookOpen, Home, LayoutGrid } from 'lucide-react';

type Section = 'home' | 'leagues' | 'tools' | 'history';

const items = [
  { key: 'home' as Section, label: 'Home', href: '/', icon: Home },
  { key: 'leagues' as Section, label: 'Leagues', href: '/#leagues', icon: Shield },
  { key: 'tools' as Section, label: 'Tools', href: '/#tools', icon: LayoutGrid },
  { key: 'history' as Section, label: 'History', href: '/gallery', icon: BookOpen },
];

/**
 * Leagues and Tools are parts of the homepage, so there the highlight follows
 * whichever part is on screen. Other pages keep the section they were given.
 */
function useSection(active?: Section) {
  const [section, setSection] = useState(active);
  useEffect(() => {
    if (active !== 'home') return;
    const update = () => {
      const reached = (id: string) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= innerHeight * 0.3;
      setSection(reached('tools') ? 'tools' : reached('leagues') ? 'leagues' : 'home');
    };
    update();
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    return () => {
      removeEventListener('scroll', update);
      removeEventListener('resize', update);
    };
  }, [active]);
  return active === 'home' ? section : active;
}

/** Cream masthead with the red rule. Links move to <SiteTabBar> on phones. */
export function SiteHeader({ active }: { active?: Section }) {
  const current = useSection(active);
  return (
    <header className="border-b-[5px] border-vermilion bg-header text-header-foreground">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-press-ink focus:px-4 focus:py-2 focus:text-newsprint">
        Skip to content
      </a>
      <div className="mx-auto flex max-w-page items-center justify-between gap-6 px-4 py-2.5 md:px-8">
        <a href="/" className="flex items-center gap-3 focus-visible:outline-vermilion">
          <img src="/images/brand/logos/kff-logo.svg" alt="" width={40} height={48} className="h-12 w-auto" />
          <span>
            <span className="heading-5 block font-bold">Knuckleheads</span>
            <span className="block text-[0.8125rem] font-semibold leading-tight">Fantasy Football</span>
          </span>
        </a>
        <nav aria-label="Main" className="hidden gap-8 md:flex">
          {items.map((i) => (
            <a
              key={i.key}
              href={i.href}
              aria-current={i.key === current ? 'true' : undefined}
              className="border-b-[3px] border-transparent py-1.5 font-bold transition-colors duration-150 hover:border-press-ink/40 focus-visible:outline-vermilion aria-[current]:border-vermilion"
            >
              {i.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}

/** The same four links on every page, fixed to the bottom on phones. */
export function SiteTabBar({ active }: { active?: Section }) {
  const current = useSection(active);
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t-2 border-newsprint bg-bar pb-[env(safe-area-inset-bottom)] text-bar-foreground md:hidden"
    >
      {items.map((i) => (
        <a
          key={i.key}
          href={i.href}
          aria-current={i.key === current ? 'true' : undefined}
          className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.8125rem] font-bold focus-visible:-outline-offset-4 aria-[current]:bg-primary aria-[current]:text-primary-foreground"
        >
          <i.icon size={20} aria-hidden />
          {i.label}
        </a>
      ))}
    </nav>
  );
}

const LEAGUE_LINKS = [
  { key: 'hub', label: 'Hub', href: (l: string) => `/${l}` },
  { key: 'draft-order', label: 'Draft Order', href: (l: string) => `/draft-order/${l}` },
  { key: 'standings', label: 'Standings', href: (l: string) => `/standings/${l}` },
  { key: 'rosters', label: 'Rosters', href: (l: string) => `/rosters/${l}` },
];

/** Links within one league, under the page header. */
export function LeagueTabs({ league, active }: { league: string; active: string }) {
  return (
    <nav aria-label={`${league.toUpperCase()} pages`} className="border-b-2 border-border">
      <ul className="-mb-0.5 flex gap-6 overflow-x-auto">
        {LEAGUE_LINKS.map((l) => (
          <li key={l.key}>
            <a
              href={l.href(league)}
              aria-current={l.key === active ? 'page' : undefined}
              className="flex h-11 items-center whitespace-nowrap border-b-[3px] border-transparent text-[0.9375rem] font-semibold text-text-secondary transition-colors duration-150 hover:text-foreground focus-visible:-outline-offset-2 aria-[current]:border-selected-mark aria-[current]:text-foreground"
            >
              {l.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
