import React from 'react';
import { ChevronRight, Clock, ExternalLink, FileText } from 'lucide-react';
import { getLeague, LeagueCode } from '../../../lib/leagues';
import { GameProgram } from './GameProgram';
import { HubStandings } from './HubStandings';
import { SiteFooter } from './SiteFooter';
import { LeagueTabs, SiteHeader, SiteTabBar } from './SiteNav';
import { StitchedPatch } from './StitchedPatch';

export function hubMetadata(code: LeagueCode) {
  const l = getLeague(code)!;
  return { title: `${code.toUpperCase()}: ${l.name}`, description: `Tools, standings and rules for ${l.name}.` };
}

/** One league's home: its tools, the top of the standings, and MFL links. */
export default function LeagueHub({ code }: { code: LeagueCode }) {
  const l = getLeague(code)!;
  const live = l.tools.filter((t) => t.href);
  const soon = l.tools.filter((t) => !t.href);

  return (
    <GameProgram theme="dark">
      <SiteHeader active="leagues" />
      <main id="main" className="mx-auto max-w-page px-4 pb-14 pt-5 md:px-8 md:pb-20 md:pt-8">
        <StitchedPatch className="flex items-center gap-4 p-4 max-[359px]:flex-col max-[359px]:items-start md:gap-8 md:p-8">
          <img src={`/images/brand/crests/${code}-logo.svg`} alt="" width={144} height={144} className="size-20 shrink-0 md:size-36" />
          <div className="min-w-0">
            <h1 className="heading-1">{l.name}</h1>
            <p className="mt-1.5 md:text-lg">{l.tagline} {l.teams} teams.</p>
          </div>
        </StitchedPatch>

        <div className="mt-4"><LeagueTabs league={code} active="hub" /></div>

        <div className="mt-8 grid gap-12 lg:grid-cols-[3fr_2fr] lg:gap-14">
          <section aria-labelledby="tools">
            <h2 id="tools" className="heading-3 border-b-[3px] border-divider pb-2">Tools</h2>
            <ul>
              {live.map((t) => {
                const pdf = t.href!.endsWith('.pdf');
                return (
                  <li key={t.name} className="border-b border-border">
                    <a
                      href={t.href}
                      {...(pdf ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                      className="group -mx-3 flex min-h-14 items-center gap-4 px-3 py-3 transition-colors duration-150 hover:bg-surface-raised"
                    >
                      <span className="flex-1">
                        <span className="block text-lg font-bold leading-snug">{t.name}{pdf && <span className="sr-only"> (PDF, opens in a new tab)</span>}</span>
                        <span className="mt-0.5 block text-[0.9375rem] text-text-secondary">{t.desc}</span>
                      </span>
                      {pdf ? <FileText size={20} aria-hidden className="shrink-0 text-link" /> : <ChevronRight size={20} aria-hidden className="shrink-0 text-link" />}
                    </a>
                  </li>
                );
              })}
              {soon.map((t) => (
                <li key={t.name} className="flex min-h-14 items-center gap-4 border-b border-border py-3 text-muted-foreground">
                  <span className="flex-1">
                    <span className="block text-lg font-bold leading-snug">{t.name}</span>
                    <span className="mt-0.5 block text-[0.9375rem]">{t.desc}</span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[0.875rem] font-semibold"><Clock size={15} aria-hidden /> Coming soon</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="grid content-start gap-10">
            <HubStandings league={code} teams={l.teams} />
            <section aria-labelledby="mfl">
              <h2 id="mfl" className="heading-3 border-b-[3px] border-divider pb-2">On MyFantasyLeague</h2>
              <ul>
                {l.mflLinks.map((m) => (
                  <li key={m.label} className="border-b border-border">
                    <a href={m.href} target="_blank" rel="noopener noreferrer" className="-mx-3 flex min-h-12 items-center justify-between gap-4 px-3 font-semibold transition-colors duration-150 hover:bg-surface-raised">
                      <span>{m.label}<span className="sr-only"> on MFL (opens in a new tab)</span></span>
                      <ExternalLink size={17} aria-hidden className="text-link" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
      <SiteTabBar active="leagues" />
    </GameProgram>
  );
}
