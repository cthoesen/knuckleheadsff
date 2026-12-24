'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Figures, LeagueTitle, LoadFailed, LoadingTable, PageShell, SearchField, useApi } from '../components/gp/LeaguePage';
import { Button } from '../components/ui/button';
import { MAX_KEEPERS } from '../../lib/kkl';

interface Keeper {
  playerId: string;
  player: string;
  keeperRound: string | null; // "K10"
  keeperDraftPick: string | null; // "9.10"
  yearsRemaining: number | null;
  pyRoundDrafted: number | null;
}
interface Team { team: string; draftPicks: string[]; keepers: Keeper[] }
interface BoardData {
  season: string;
  generatedAt: string;
  teamsInLeague: number;
  teamsReported: number;
  totalKeepers: number;
  teams: Team[];
}

function updated(iso: string) {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '-' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Where the cost came from, and whether another keeper pushed this one up. */
function keeperNote(k: Keeper, lastSeason: number) {
  const round = Number(k.keeperRound?.replace('K', ''));
  const used = parseInt(k.keeperDraftPick ?? '', 10);
  const from = k.pyRoundDrafted ? `${lastSeason} round ${k.pyRoundDrafted}` : k.pyRoundDrafted === 0 ? `Undrafted in ${lastSeason}` : '';
  return [from, round && used && used < round ? `Cost round ${round}, moved up to ${used}` : ''].filter(Boolean).join('. ');
}

export default function KKLKeeperBoard() {
  const { data, error, isLoading, refreshing, refresh } = useApi<BoardData>('/api/kkl-keepers');
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const shown = useMemo(() => {
    const hit = (name: string) => [name, name.split(', ').reverse().join(' ')].some((v) => v.toLowerCase().includes(q));
    return (data?.teams ?? [])
      .map((t) => ({ ...t, visible: !q || t.team.toLowerCase().includes(q) ? t.keepers : t.keepers.filter((k) => hit(k.player)) }))
      .filter((t) => !q || t.visible.length > 0 || t.team.toLowerCase().includes(q));
  }, [data, q]);

  if (!data)
    return (
      <PageShell>
        <LeagueTitle code="kkl" title="KKL Keeper Board" />
        {isLoading ? <LoadingTable message="Setting up the board&hellip;" /> : <LoadFailed what="The keeper board" error={error} refreshing={refreshing} onRetry={refresh} />}
      </PageShell>
    );

  const missing = data.teamsInLeague - data.teamsReported;
  return (
    <PageShell>
      <LeagueTitle code="kkl" title={`${data.season} KKL Keeper Board`} />
      <p className="mt-5 max-w-[60ch] text-pretty text-text-secondary">Every keeper declared for {data.season} and the draft pick each one used.</p>
      <div className="mt-5">
        <Figures items={[
          { label: 'Keepers', value: data.totalKeepers },
          { label: 'Teams reported', value: `${data.teamsReported} of ${data.teamsInLeague}` },
          { label: 'Updated', value: updated(data.generatedAt) },
        ]} />
      </div>
      {missing > 0 && (
        <p className="mt-4 flex items-start gap-2 border-2 border-warning p-4">
          <AlertTriangle size={18} aria-hidden className="mt-0.5 shrink-0 text-warning" />
          {missing} {missing === 1 ? "team hasn't" : "teams haven't"} sent in keepers yet. An empty team here means nothing received, not that they&apos;re keeping nobody.
        </p>
      )}
      <div className="mt-6 sm:w-72"><SearchField id="player" label="Player or team" placeholder="Find a keeper" value={query} onChange={setQuery} /></div>

      {shown.length === 0 && (
        <div className="mt-6 border-2 border-input p-6">
          <p className="font-bold">No keepers match.</p>
          <p className="mt-1 text-text-secondary">Check the spelling, or show every team.</p>
          <Button variant="outline" className="mt-4" onClick={() => setQuery('')}>Show all teams</Button>
        </div>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((t) => {
          const used = new Set(t.keepers.map((k) => k.keeperDraftPick));
          const left = t.draftPicks.filter((p) => !used.has(p)).length;
          return (
            <section key={t.team} aria-label={t.team} className="flex min-w-0 flex-col border-2 border-input">
              <div className="flex items-baseline justify-between gap-3 bg-table-head px-3 py-2.5 text-table-head-foreground md:px-4">
                <h2 className="min-w-0 break-words font-sans text-lg font-bold leading-snug">{t.team}</h2>
                <span className="num whitespace-nowrap font-semibold">{t.keepers.length} of {MAX_KEEPERS}</span>
              </div>
              {t.visible.length === 0 ? (
                <p className="px-3 py-6 text-text-secondary md:px-4">No keepers reported.</p>
              ) : (
                <table className="w-full">
                  <thead className="text-[0.9375rem] text-text-secondary">
                    <tr>
                      <th scope="col" className="px-3 py-2 text-left md:px-4">Player</th>
                      <th scope="col" className="px-2 py-2 text-right">Years</th>
                      <th scope="col" className="px-3 py-2 text-right md:px-4">Pick</th>
                    </tr>
                  </thead>
                  <tbody>
                    {t.visible.map((k) => (
                      <tr key={k.playerId} className="border-t border-border align-top">
                        <th scope="row" className="px-3 py-2 text-left font-semibold md:px-4">
                          {k.player}
                          <span className="block text-[0.875rem] font-normal text-muted-foreground">{keeperNote(k, Number(data.season) - 1)}</span>
                        </th>
                        <td className="num px-2 py-2 text-right text-text-secondary">{k.yearsRemaining ?? '-'}</td>
                        <td className="num px-3 py-2 text-right font-bold md:px-4">{k.keeperDraftPick ?? '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <div className="mt-auto border-t-2 border-input px-3 py-3 md:px-4">
                <h3 className="font-sans text-[0.9375rem] font-bold">{left} draft picks left</h3>
                <ul className="num mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[0.9375rem]">
                  {t.draftPicks.map((p) => (
                    <li key={p}>{used.has(p) ? <s className="text-muted-foreground"><span className="sr-only">Used on a keeper: </span>{p}</s> : p}</li>
                  ))}
                </ul>
              </div>
            </section>
          );
        })}
      </div>
      <p className="mt-6 max-w-[70ch] text-pretty text-[0.9375rem] text-text-secondary">
        Years left include {data.season}. Crossed-out picks were used on keepers. Players who weren&apos;t drafted in {Number(data.season) - 1} cost a 12th-round pick.
      </p>
    </PageShell>
  );
}
