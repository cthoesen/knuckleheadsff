'use client';

import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { LeagueTitle, LoadFailed, LoadingTable, PageShell, RefreshButton, RefreshFailed, td, tdWrap, th, useApi } from '../components/gp/LeaguePage';
import {  } from '../../lib/kdl';
import { dollars } from '../../lib/money';

interface UnassignedPlayer {
  name: string;
  nflTeam: string;
  franchise: string;
  position: string;
  salary: number;
  isTaxi: boolean;
}

export default function KDLYearsPage() {
  const { data, error, isLoading, refreshing, refresh } = useApi<{ season: string; players: UnassignedPlayer[] }>('/api/kdl-years-data');
  const teams = useMemo(() => {
    const map = new Map<string, UnassignedPlayer[]>();
    (data?.players ?? []).forEach((p) => map.set(p.franchise, [...(map.get(p.franchise) ?? []), p]));
    return [...map.entries()];
  }, [data]);

  if (!data)
    return (
      <PageShell>
        <LeagueTitle code="kdl" title="KDL Unassigned Years" />
        {isLoading ? <LoadingTable message="Checking every roster on MFL&hellip;" /> : <LoadFailed what="The rosters" error={error} refreshing={refreshing} onRetry={refresh} />}
      </PageShell>
    );

  const n = data.players.length;
  return (
    <PageShell>
      <LeagueTitle code="kdl" title={`${data.season} KDL Unassigned Years`} />
      <RefreshFailed error={error} what="this is the last list that loaded" />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        {n > 0 ? (
          <p role="status" className="flex items-center gap-2 text-lg font-bold"><AlertTriangle size={20} aria-hidden className="shrink-0 text-warning" /> {n} {n === 1 ? 'player needs' : 'players need'} contract years.</p>
        ) : (
          <p role="status" className="flex items-center gap-2 text-lg font-bold"><CheckCircle2 size={20} aria-hidden className="shrink-0 text-success" /> All clear.</p>
        )}
        <RefreshButton refreshing={refreshing} onClick={refresh} />
      </div>

      {n === 0 ? (
        <div className="mt-6 border-2 border-input p-6 md:p-8">
          <h2 className="heading-3">Every player has years.</h2>
          <p className="mt-2 max-w-[56ch] text-text-secondary">Nobody owes the commissioner anything. New waiver pickups show up here until their contract years are set on MFL.</p>
        </div>
      ) : (
        <div className="mt-6 grid gap-10">
          {teams.map(([name, players]) => (
            <section key={name} aria-label={name}>
              <div className="mb-3 flex items-baseline justify-between gap-4">
                <h2 className="heading-4 min-w-0 break-words">{name}</h2>
                <span className="num whitespace-nowrap text-[0.9375rem] text-text-secondary">{players.length} {players.length === 1 ? 'player' : 'players'}</span>
              </div>
              <table className="w-full border-2 border-input">
                <thead className="bg-table-head text-table-head-foreground">
                  <tr>
                    <th scope="col" className={`${th} text-left`}>Player</th>
                    <th scope="col" className={`${th} text-left`}>Pos</th>
                    <th scope="col" className={`${th} text-left`}>NFL</th>
                    <th scope="col" className={`${th} text-right`}>Salary</th>
                  </tr>
                </thead>
                <tbody>
                  {players.map((p, i) => (
                    <tr key={`${p.name}-${p.nflTeam}`} className={i ? 'border-t border-border' : ''}>
                      <th scope="row" className={`${tdWrap} text-left font-semibold`}>{p.name}{p.isTaxi && <span className="ml-2 text-[0.875rem] font-normal text-muted-foreground">Taxi</span>}</th>
                      <td className={`${td} text-text-secondary`}>{p.position}</td>
                      <td className={`${td} text-text-secondary`}>{p.nflTeam}</td>
                      <td className={`${td} num text-right`}>{dollars(p.salary)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      )}
    </PageShell>
  );
}
