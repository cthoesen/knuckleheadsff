'use client';

import React, { useState } from 'react';
import { Download } from 'lucide-react';
import {
  CopyForExcel, LeagueSelect, LeagueTitle, LoadFailed, LoadingTable, PageShell, RefreshButton, RefreshFailed,
  ToggleChip, UnknownLeague, showPoints, td, tdWrap, th, useLeagueCode, useLeagueData,
} from '../../components/gp/LeaguePage';
import { formatFetched, toTsv } from '../../components/kff/SheetTools';
import { Button } from '../../components/ui/button';

interface Row {
  rank: number;
  divisionRank: number | null;
  franchiseId: string;
  team: string;
  division: string;
  wins: number;
  losses: number;
  ties: number;
  pct: number;
  divWins: number;
  divLosses: number;
  divTies: number;
  pointsFor: number;
  pointsAgainst: number;
  avgPointsFor: number;
  avgPointsAgainst: number;
  streak: string;
}

interface StandingsData {
  league: string;
  leagueName: string;
  season: string;
  divisions: string[];
  fetchedAt: string;
  rows: Row[];
}

const pct = (n: number) => (n >= 1 ? n.toFixed(3) : n.toFixed(3).replace(/^0/, ''));
const record = (w: number, l: number, t: number) => `${w}-${l}${t ? `-${t}` : ''}`;

/**
 * Columns in the order they are copied. Excel splits pasted text on tabs, and
 * W / L / T go in separate columns so they arrive as numbers, not as a
 * "7-1-0" string Excel might read as a date.
 */
const COPY_COLUMNS: [string, (r: Row) => string | number][] = [
  ['Rank', (r) => r.rank],
  ['Team', (r) => r.team],
  ['Division', (r) => r.division],
  ['Div Rank', (r) => r.divisionRank ?? ''],
  ['W', (r) => r.wins],
  ['L', (r) => r.losses],
  ['T', (r) => r.ties],
  ['Pct', (r) => r.pct.toFixed(3)],
  ['Div W', (r) => r.divWins],
  ['Div L', (r) => r.divLosses],
  ['Div T', (r) => r.divTies],
  ['PF', (r) => r.pointsFor.toFixed(2)],
  ['PA', (r) => r.pointsAgainst.toFixed(2)],
  ['Avg PF', (r) => r.avgPointsFor.toFixed(1)],
  ['Avg PA', (r) => r.avgPointsAgainst.toFixed(1)],
  ['Streak', (r) => r.streak],
  ['Franchise ID', (r) => r.franchiseId],
];

function rowsToTsv(rows: Row[]) {
  return toTsv(COPY_COLUMNS.map(([h]) => h), rows.map((r) => COPY_COLUMNS.map(([, f]) => f(r))));
}

/** "W3" and "L1" already say it; color only backs them up. */
function Streak({ streak }: { streak: string }) {
  return <span className={streak.startsWith('W') ? 'font-bold text-success' : 'text-text-secondary'}>{streak || '-'}</span>;
}

export default function StandingsPage() {
  const { code, known, CODE } = useLeagueCode();
  const { data, error, isLoading, refreshing, refresh } = useLeagueData<StandingsData>('standings', code, known);
  const [view, setView] = useState<'overall' | 'division'>('overall');

  if (!known) return <UnknownLeague page="standings" code={code} />;

  const title = `${data ? `${data.season} ` : ''}${CODE} Standings`;
  if (!data)
    return (
      <PageShell>
        <LeagueTitle page="standings" code={code} title={title} />
        {isLoading
          ? <LoadingTable message="Pulling the standings from MFL&hellip;" />
          : <LoadFailed what="The standings" error={error} refreshing={refreshing} onRetry={refresh} />}
      </PageShell>
    );

  const hasDivisions = data.divisions.length > 0;
  const showTies = data.rows.some((r) => r.ties > 0 || r.divTies > 0);
  const byDivision = view === 'division' && hasDivisions;
  const groups = byDivision
    ? data.divisions.map((d) => ({ name: d as string | null, rows: data.rows.filter((r) => r.division === d) }))
    : [{ name: null as string | null, rows: data.rows }];
  const games = Math.max(0, ...data.rows.map((r) => r.wins + r.losses + r.ties));
  const facts = [
    { label: 'Games', value: games },
    { label: 'Season', value: data.season },
    { label: 'Pulled from MFL', value: formatFetched(data.fetchedAt) },
  ];
  const wlt = (w: number, l: number, t: number) => (showTies ? `${w}-${l}-${t}` : record(w, l, 0));

  return (
    <PageShell>
      <LeagueTitle page="standings" code={code} title={title} teams={data.rows.length} facts={facts} />
      <RefreshFailed what="these are the standings" error={error} fetchedAt={data.fetchedAt} />

      <div className="mt-6 flex flex-wrap items-end gap-3 md:gap-4">
        <div className="w-24 sm:w-40"><LeagueSelect page="standings" code={code} /></div>
        {hasDivisions && (
          <div role="group" aria-label="Show standings" className="flex gap-2">
            <ToggleChip on={!byDivision} onClick={() => setView('overall')}>Overall</ToggleChip>
            <ToggleChip on={byDivision} onClick={() => setView('division')}>Divisions</ToggleChip>
          </div>
        )}
        <div className="flex w-full gap-2 sm:gap-3 lg:ml-auto lg:w-auto">
          <RefreshButton refreshing={refreshing} onClick={refresh} />
          <Button asChild variant="outline" className="max-[359px]:px-3">
            <a href={`/api/standings/${code}?format=csv`} download={`${code}-standings-${data.season}.csv`}><Download aria-hidden /> CSV</a>
          </Button>
          <CopyForExcel getText={() => rowsToTsv(data.rows)} what="Standings" />
        </div>
      </div>

      <div className="mt-6 grid gap-10">
        {groups.map((g) => (
          <section key={g.name ?? 'overall'} aria-label={g.name ?? 'Overall standings'}>
            {g.name && <h2 className="heading-4 mb-3">{g.name}</h2>}
            <div className="border-2 border-input">
              {/* Phones: rank, team and record first; the rest on a second line. */}
              <div aria-hidden className="grid grid-cols-[2rem_1fr_auto] gap-x-3 bg-table-head px-3 py-2 text-[0.875rem] font-bold text-table-head-foreground lg:hidden">
                <span className="text-right">#</span><span>Team</span><span>{showTies ? 'W-L-T' : 'W-L'}</span>
              </div>
              <ol className="lg:hidden">
                {g.rows.map((r, i) => (
                  <li key={r.franchiseId} className={`grid grid-cols-[2rem_1fr_auto] gap-x-3 px-3 py-2.5 ${i ? 'border-t border-border' : ''}`}>
                    <span className="num text-right text-lg font-bold leading-6">{byDivision ? r.divisionRank : r.rank}</span>
                    <span className="min-w-0 break-words font-bold leading-6">{r.team}</span>
                    <span className="num text-right font-bold leading-6">{wlt(r.wins, r.losses, r.ties)}</span>
                    <span className="num col-span-2 col-start-2 mt-0.5 text-[0.9375rem] text-text-secondary">
                      {showPoints(r.pointsFor)} PF, {showPoints(r.pointsAgainst)} PA
                    </span>
                    <span className="num col-span-2 col-start-2 mt-0.5 text-[0.875rem] text-muted-foreground">
                      {hasDivisions && `${byDivision ? '' : `${r.division}, `}${wlt(r.divWins, r.divLosses, r.divTies)} in division, `}streak <Streak streak={r.streak} />
                    </span>
                  </li>
                ))}
              </ol>

              <table className="hidden w-full border-collapse lg:table">
                <thead className="bg-table-head text-table-head-foreground">
                  <tr>
                    <th scope="col" className={`${th} w-14 text-right`}><abbr title={byDivision ? 'Division rank' : 'Rank'} className="no-underline">#</abbr></th>
                    <th scope="col" className={`${th} text-left`}>Team</th>
                    {hasDivisions && !byDivision && <th scope="col" className={`${th} text-left`}>Division</th>}
                    <th scope="col" className={`${th} text-right`}>{showTies ? 'W-L-T' : 'W-L'}</th>
                    <th scope="col" className={`${th} text-right`}>Pct</th>
                    {hasDivisions && <th scope="col" className={`${th} text-right`}><abbr title="Division record" className="no-underline">Div</abbr></th>}
                    <th scope="col" className={`${th} text-right`}><abbr title="Points for" className="no-underline">PF</abbr></th>
                    <th scope="col" className={`${th} text-right`}><abbr title="Points against" className="no-underline">PA</abbr></th>
                    <th scope="col" className={`${th} text-right`}>Avg PF</th>
                    <th scope="col" className={`${th} text-right`}>Avg PA</th>
                    <th scope="col" className={`${th} text-right`}>Streak</th>
                  </tr>
                </thead>
                <tbody>
                  {g.rows.map((r, i) => (
                    <tr key={r.franchiseId} className={`${i ? 'border-t border-border' : ''} transition-colors duration-150 hover:bg-surface-raised`}>
                      <td className={`${td} num text-right font-bold`}>{byDivision ? r.divisionRank : r.rank}</td>
                      <th scope="row" className={`${tdWrap} text-left font-semibold`}>{r.team}</th>
                      {hasDivisions && !byDivision && <td className={`${tdWrap} text-text-secondary`}>{r.division}</td>}
                      <td className={`${td} num text-right font-bold`}>{wlt(r.wins, r.losses, r.ties)}</td>
                      <td className={`${td} num text-right`}>{pct(r.pct)}</td>
                      {hasDivisions && <td className={`${td} num text-right text-text-secondary`}>{wlt(r.divWins, r.divLosses, r.divTies)}</td>}
                      <td className={`${td} num text-right`}>{showPoints(r.pointsFor)}</td>
                      <td className={`${td} num text-right text-text-secondary`}>{showPoints(r.pointsAgainst)}</td>
                      <td className={`${td} num text-right`}>{r.avgPointsFor.toFixed(1)}</td>
                      <td className={`${td} num text-right text-text-secondary`}>{r.avgPointsAgainst.toFixed(1)}</td>
                      <td className={`${td} num text-right`}><Streak streak={r.streak} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>

      <p className="mt-4 max-w-[56ch] text-pretty text-[0.9375rem] text-text-secondary">
        Copy for Excel and CSV always give you the full standings in overall order, one value per cell, with division and
        franchise ID columns for lookups.
      </p>
    </PageShell>
  );
}
