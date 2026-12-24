'use client';

import React, { useMemo, useState } from 'react';
import {
  Figures, LeagueTitle, LoadFailed, LoadingTable, PageShell, RefreshButton, RefreshFailed, SearchField, SelectField,
  ToggleChip, td, tdWrap, th, useApi,
} from '../components/gp/LeaguePage';
import { Button } from '../components/ui/button';
import { KeeperInput, KeeperTerms, MAX_ACTIVE_KEEPERS, MAX_TAXI_KEEPERS, keeperTerms } from '../../lib/bsb';

interface BSBPlayer extends KeeperInput {
  id: string;
  name: string;
  position: string;
  nflTeam: string;
  franchise: string;
}
type Row = BSBPlayer & { terms: KeeperTerms };

const ALL = 'all';
const yearsLabel = (n: number) => (n === 1 ? 'Final year' : `${n} years`);

export default function BSBKeeperPage() {
  const { data, error, isLoading, refreshing, refresh } = useApi<{ season: string; players: BSBPlayer[] }>('/api/bsb-league-data');
  const [query, setQuery] = useState('');
  const [team, setTeam] = useState(ALL);
  const [eligibleOnly, setEligibleOnly] = useState(false);

  const teams = useMemo(() => {
    const map = new Map<string, Row[]>();
    (data?.players ?? []).forEach((p) => {
      if (!map.has(p.franchise)) map.set(p.franchise, []);
      map.get(p.franchise)!.push({ ...p, terms: keeperTerms(p) });
    });
    return [...map.entries()].map(([name, players]) => ({ name, players, eligible: players.filter((p) => p.terms.eligible).length }));
  }, [data]);

  if (!data)
    return (
      <PageShell>
        <LeagueTitle code="bsb" title="BSB Keeper Analyzer" />
        {isLoading ? <LoadingTable message="Pulling every roster from MFL&hellip;" /> : <LoadFailed what="The rosters" error={error} refreshing={refreshing} onRetry={refresh} />}
      </PageShell>
    );

  const year = Number(data.season) + 1;
  const q = query.trim().toLowerCase();
  const shown = teams
    .filter((t) => team === ALL || t.name === team)
    .map((t) => ({
      ...t,
      visible: t.players.filter((p) => (!eligibleOnly || p.terms.eligible)
        && (!q || [p.name, p.name.split(', ').reverse().join(' ')].some((v) => v.toLowerCase().includes(q)))),
    }))
    .filter((t) => t.visible.length > 0);
  const eligible = teams.reduce((n, t) => n + t.eligible, 0);
  const pick = (p: Row) => p.acquired || 'Undrafted';
  const taxi = (p: Row) => p.isTaxi && <span className="ml-2 text-[0.875rem] font-normal text-muted-foreground">Taxi</span>;

  return (
    <PageShell>
      <LeagueTitle code="bsb" title={`${year} BSB Keeper Analyzer`} teams={teams.length} />
      <RefreshFailed error={error} what="these are the last rosters that loaded" />
      <p className="mt-5 max-w-[60ch] text-pretty text-text-secondary">
        Who each team can keep in {year}, and the draft round each player would cost. Teams can keep up to {MAX_ACTIVE_KEEPERS} from the active roster, plus {MAX_TAXI_KEEPERS} who are still on taxi.
      </p>
      <div className="mt-5">
        <Figures items={[
          { label: 'Keeper limit', value: `${MAX_ACTIVE_KEEPERS} active + ${MAX_TAXI_KEEPERS} taxi`, note: 'Per team' },
          { label: 'Players', value: data.players.length },
          { label: 'Can be kept', value: eligible },
          { label: "Can't be kept", value: data.players.length - eligible },
        ]} />
      </div>
      <div className="mt-6 grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:flex lg:gap-4">
        <div className="lg:w-64">
          <SelectField id="team" label="Team" value={team} onChange={setTeam}>
            <option value={ALL}>All teams</option>
            {teams.map((t) => <option key={t.name} value={t.name}>{t.name.trim()}</option>)}
          </SelectField>
        </div>
        <div className="lg:w-64"><SearchField id="player" label="Player" placeholder="Find a player" value={query} onChange={setQuery} /></div>
        <div className="flex gap-2 sm:col-span-2">
          <div role="group" aria-label="Show players" className="flex gap-2">
            <ToggleChip on={!eligibleOnly} onClick={() => setEligibleOnly(false)}>All</ToggleChip>
            <ToggleChip on={eligibleOnly} onClick={() => setEligibleOnly(true)}>Can be kept</ToggleChip>
          </div>
          <RefreshButton refreshing={refreshing} onClick={refresh} />
        </div>
      </div>

      {shown.length === 0 && (
        <div className="mt-6 border-2 border-input p-6">
          <p className="font-bold">No players match.</p>
          <p className="mt-1 text-text-secondary">Check the spelling, or show every team.</p>
          <Button variant="outline" className="mt-4" onClick={() => { setQuery(''); setTeam(ALL); setEligibleOnly(false); }}>Show all players</Button>
        </div>
      )}

      <div className="mt-8 grid gap-12">
        {shown.map((t) => (
          <section key={t.name} aria-label={t.name}>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6">
              <h2 className="heading-3 min-w-0 break-words">{t.name}</h2>
              <p className="num text-text-secondary">{t.eligible} of {t.players.length} can be kept</p>
            </div>
            <div className="border-2 border-input">
              <ul className="lg:hidden">
                {t.visible.map((p, i) => (
                  <li key={p.id} className={`flex justify-between gap-3 px-3 py-2.5 ${i ? 'border-t border-border' : ''}`}>
                    <div className="min-w-0">
                      <div className={`break-words font-bold ${p.terms.eligible ? '' : 'text-text-secondary'}`}>{p.name}</div>
                      <div className="text-[0.9375rem] text-text-secondary">{p.position} {p.nflTeam}, {p.acquired ? `pick ${p.acquired}` : 'undrafted'}{p.isTaxi && ', taxi'}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className={p.terms.eligible ? 'num font-bold' : 'font-semibold text-text-secondary'}>{p.terms.eligible ? `Round ${p.terms.round}` : "Can't keep"}</div>
                      <div className="text-[0.9375rem] text-text-secondary">{p.terms.eligible ? yearsLabel(p.terms.years) : p.terms.reason}</div>
                    </div>
                  </li>
                ))}
              </ul>
              <table className="hidden w-full table-fixed border-collapse lg:table">
                <thead className="bg-table-head text-table-head-foreground">
                  <tr>
                    <th scope="col" className={`${th} text-left`}>Player</th>
                    <th scope="col" className={`${th} w-20 text-left`}>Pos</th>
                    <th scope="col" className={`${th} w-20 text-left`}>NFL</th>
                    <th scope="col" className={`${th} w-28 text-right`}>{data.season} pick</th>
                    <th scope="col" className={`${th} w-28 text-right`}>{year} round</th>
                    <th scope="col" className={`${th} w-28 text-right`}>Moves up</th>
                    <th scope="col" className={`${th} w-28 text-right`}>Years left</th>
                    <th scope="col" className={`${th} w-44 text-left`}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {t.visible.map((p, i) => (
                    <tr key={p.id} className={`${i ? 'border-t border-border' : ''} transition-colors duration-150 hover:bg-surface-raised`}>
                      <th scope="row" className={`${tdWrap} text-left font-semibold`}>{p.name}{taxi(p)}</th>
                      <td className={`${td} text-text-secondary`}>{p.position}</td>
                      <td className={`${td} text-text-secondary`}>{p.nflTeam}</td>
                      <td className={`${td} num text-right text-text-secondary`}>{pick(p)}</td>
                      <td className={`${td} num text-right text-lg font-bold`}>{p.terms.eligible ? p.terms.round : '-'}</td>
                      <td className={`${td} num text-right text-text-secondary`}>{p.terms.eligible ? (p.terms.up ? `${p.terms.up} rounds` : 'Stays put') : '-'}</td>
                      <td className={`${td} num text-right`}>{p.terms.eligible ? yearsLabel(p.terms.years) : '-'}</td>
                      <td className={`${td} ${p.terms.eligible ? 'font-semibold text-success' : 'text-text-secondary'}`}>{p.terms.eligible ? 'Can be kept' : p.terms.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>

      <section className="mt-12">
        <h2 className="heading-3 border-b-[3px] border-divider pb-2">Keeper rules</h2>
        <ul className="mt-5 grid max-w-[60ch] list-disc gap-2.5 text-pretty pl-5 text-text-secondary marker:text-selected-mark">
          <li>The Accelerator: a keeper moves up 2 rounds from his last pick the first year, 3 the second and 4 the third (Article XII).</li>
          <li>Players can be kept for 3 years in a row.</li>
          <li>Undrafted players and anyone picked in rounds 1 to 5 can&apos;t be kept.</li>
          <li>Teams can keep {MAX_ACTIVE_KEEPERS + MAX_TAXI_KEEPERS} at most, and only {MAX_ACTIVE_KEEPERS} of them from the active roster. The other {MAX_TAXI_KEEPERS} spots are for taxi players only.</li>
          <li>A player who has never left taxi, and starts the new season there, costs the same round as last year. Once he&apos;s promoted, he moves up 2 rounds the next season.</li>
          <li>Keeper years count down every season, including seasons spent on taxi.</li>
          <li>If two of your keepers land on the same round, one moves up to your next open round. The rounds here don&apos;t include that.</li>
        </ul>
      </section>
    </PageShell>
  );
}
