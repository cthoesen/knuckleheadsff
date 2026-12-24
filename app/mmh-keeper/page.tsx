'use client';

import React, { useMemo, useState } from 'react';
import {
  Figures, LeagueTitle, LoadFailed, LoadingTable, PageShell, RefreshButton, RefreshFailed, SearchField, SelectField,
  td, tdWrap, th, useApi,
} from '../components/gp/LeaguePage';
import { Button } from '../components/ui/button';
import { KeeperInput, SALARY_CAP, baseOf, capSalary, keeperTerms } from '../../lib/mmh';
import { dollars } from '../../lib/money';

interface MMHPlayer extends KeeperInput {
  id: string;
  name: string;
  nflTeam: string;
  franchise: string;
  contractInfo: string; // "R26" for a 2026 rookie draft pick
  acquired: string; // rookie pick, "1.04"
  points: number | null;
}
type Planned = MMHPlayer & ReturnType<typeof keeperTerms>;

const ALL = 'all';
const POSITIONS = ['QB', 'RB', 'WR', 'TE', 'PK', 'K', 'DE', 'DT', 'NT', 'LB', 'CB', 'S', 'DB'];
const GROUP = [0, 1, 2, 3, 4, 4, 5, 5, 5, 6, 7, 7, 7];
const order = (p: Planned) => (p.isTaxi ? 100 : 0) + (GROUP[POSITIONS.indexOf(p.position)] ?? 99);

function notes(p: Planned) {
  const year = p.contractInfo.match(/R(\d{2})/)?.[1];
  return [p.isTaxi && 'Taxi', p.isIR && 'IR', year && `20${year} rookie draft${p.acquired && ` ${p.acquired}`}`].filter(Boolean).join(', ');
}
const yearsLabel = (n: number) => (n === 1 ? 'Final year' : `${n} years`);

export default function MMHKeeperPage() {
  const { data, error, isLoading, refreshing, refresh } = useApi<{ season: string; pointsSeason: string; players: MMHPlayer[] }>('/api/mmh-league-data');
  const [query, setQuery] = useState('');
  const [team, setTeam] = useState(ALL);
  const [released, setReleased] = useState<Set<string>>(new Set());

  const teams = useMemo(() => {
    const map = new Map<string, Planned[]>();
    (data?.players ?? []).forEach((p) => {
      if (!map.has(p.franchise)) map.set(p.franchise, []);
      map.get(p.franchise)!.push({ ...p, ...keeperTerms(p) });
    });
    return [...map.entries()].map(([name, players]) => ({ name, players: players.sort((a, b) => order(a) - order(b)) }));
  }, [data]);

  if (!data)
    return (
      <PageShell>
        <LeagueTitle code="mmh" title="MMH Salary Cap Manager" />
        {isLoading ? <LoadingTable message="Pulling every salary from MFL&hellip;" /> : <LoadFailed what="The salaries" error={error} refreshing={refreshing} onRetry={refresh} />}
      </PageShell>
    );

  const year = Number(data.season) + 1;
  const q = query.trim().toLowerCase();
  const matches = (p: Planned) => !q || [p.name, p.name.split(', ').reverse().join(' ')].some((v) => v.toLowerCase().includes(q));
  const shown = teams
    .filter((t) => team === ALL || t.name === team)
    .map((t) => ({ ...t, visible: t.players.filter(matches) }))
    .filter((t) => t.visible.length > 0);
  const kept = (p: Planned) => p.eligible && !released.has(p.id);
  const setKeep = (id: string, keep: boolean) => setReleased((s) => { const n = new Set(s); if (keep) n.delete(id); else n.add(id); return n; });

  const decide = (p: Planned, className: string) => (
    <select
      aria-label={`Your call on ${p.name}`}
      value={kept(p) ? 'keep' : 'drop'}
      onChange={(e) => setKeep(p.id, e.target.value === 'keep')}
      className={`h-11 cursor-pointer border-2 bg-card px-2 font-semibold ${kept(p) ? 'border-input' : 'border-wheat'} ${className}`}
    >
      <option value="keep">{p.isTaxi ? 'Keep on taxi' : 'Keep'}</option>
      <option value="drop">Let go</option>
    </select>
  );
  const cost = (p: Planned) => (kept(p) ? dollars(p.cost) : <><span className="sr-only">Let go, was </span><s className="font-normal text-muted-foreground">{dollars(p.cost)}</s></>);

  return (
    <PageShell>
      <LeagueTitle code="mmh" title="MMH Salary Cap Manager" teams={teams.length} />
      <RefreshFailed error={error} what="these are the last salaries that loaded" />
      <div className="mt-6 grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:flex lg:gap-4">
        <div className="lg:w-64">
          <SelectField id="team" label="Team" value={team} onChange={setTeam}>
            <option value={ALL}>All teams</option>
            {teams.map((t) => <option key={t.name} value={t.name}>{t.name.trim()}</option>)}
          </SelectField>
        </div>
        <div className="lg:w-64"><SearchField id="player" label="Player" placeholder="Find a player" value={query} onChange={setQuery} /></div>
        <div><RefreshButton refreshing={refreshing} onClick={refresh} /></div>
      </div>
      <p className="mt-3 max-w-[70ch] text-pretty text-[0.9375rem] text-text-secondary">
        Everyone who can be kept starts out as a keeper. Let players go to see your {year} cap space. Your choices stay on this
        page only and reset when you leave.
      </p>

      {shown.length === 0 && (
        <div className="mt-6 border-2 border-input p-6">
          <p className="font-bold">No players match.</p>
          <p className="mt-1 text-text-secondary">Check the spelling, or show every team.</p>
          <Button variant="outline" className="mt-4" onClick={() => { setQuery(''); setTeam(ALL); }}>Show all players</Button>
        </div>
      )}

      <div className="mt-8 grid gap-12">
        {shown.map((t) => {
          const now = t.players.reduce((n, p) => n + capSalary(p), 0);
          const keepers = t.players.filter(kept);
          const active = keepers.filter((p) => !p.isTaxi);
          const next = active.reduce((n, p) => n + p.cost, 0);
          const taxi = keepers.length - active.length;
          const out = t.players.filter((p) => !p.eligible).length;
          const of = (spent: number) => `${spent > SALARY_CAP ? 'Over the cap. ' : ''}${dollars(spent)} of ${dollars(SALARY_CAP)}`;
          return (
            <section key={t.name} aria-label={t.name}>
              <h2 className="heading-3 mb-3 break-words">{t.name}</h2>
              <Figures items={[
                { label: `${data.season} cap space`, value: dollars(SALARY_CAP - now), bad: now > SALARY_CAP, note: of(now) },
                { label: `${year} cap space`, value: dollars(SALARY_CAP - next), bad: next > SALARY_CAP, note: of(next) },
                { label: `${year} keepers`, value: active.length, note: taxi ? `Plus ${taxi} on taxi` : 'None on taxi' },
                { label: "Can't be kept", value: out, note: 'Out of keeper years' },
              ]} />
              <div className="mt-3 border-2 border-input">
                <ul className="xl:hidden">
                  {t.visible.map((p, i) => (
                    <li key={p.id} className={`px-3 py-2.5 ${i ? 'border-t border-border' : ''}`}>
                      <div className="flex justify-between gap-3">
                        <span className="min-w-0 break-words font-bold">{p.name}</span>
                        {p.eligible ? <span className="num font-bold">{cost(p)}<span className="font-normal text-text-secondary"> in {year}</span></span> : <span className="font-semibold text-text-secondary">Can&apos;t keep</span>}
                      </div>
                      <div className="text-[0.9375rem] text-text-secondary">{p.position} {p.nflTeam}{notes(p) && `, ${notes(p)}`}</div>
                      <div className="num text-[0.9375rem] text-text-secondary">
                        {dollars(p.salary)} now{baseOf(p) > 0 && baseOf(p) !== p.salary && `, ${dollars(baseOf(p))} base`}{p.points != null && `, ${p.points.toFixed(1)} pts`}{p.eligible && `, ${yearsLabel(p.years).toLowerCase()}${p.years > 1 ? ' left' : ''}`}
                      </div>
                      {p.eligible && decide(p, 'mt-2 w-full sm:w-64')}
                    </li>
                  ))}
                </ul>
                <table className="hidden w-full table-fixed border-collapse xl:table">
                  <thead className="bg-table-head text-table-head-foreground">
                    <tr>
                      <th scope="col" className={`${th} text-left`}>Player</th>
                      <th scope="col" className={`${th} w-18 text-left`}>Pos</th>
                      <th scope="col" className={`${th} w-18 text-left`}>NFL</th>
                      <th scope="col" className={`${th} w-28 text-right`}>{data.pointsSeason} pts</th>
                      <th scope="col" className={`${th} w-24 text-right`}>Salary</th>
                      <th scope="col" className={`${th} w-22 text-right`}>Base</th>
                      <th scope="col" className={`${th} w-28 text-right`}>{year} cost</th>
                      <th scope="col" className={`${th} w-32 text-right`}>Years left</th>
                      <th scope="col" className={`${th} w-48 text-left`}>Your call</th>
                    </tr>
                  </thead>
                  <tbody>
                    {t.visible.map((p, i) => (
                      <tr key={p.id} className={`${i ? 'border-t border-border' : ''} transition-colors duration-150 hover:bg-surface-raised`}>
                        <th scope="row" className={`${tdWrap} text-left font-semibold`}>
                          {p.name}{notes(p) && <span className="ml-2 text-[0.875rem] font-normal text-muted-foreground">{notes(p)}</span>}
                        </th>
                        <td className={`${td} text-text-secondary`}>{p.position}</td>
                        <td className={`${td} text-text-secondary`}>{p.nflTeam}</td>
                        <td className={`${td} num text-right text-text-secondary`}>{p.points != null ? p.points.toFixed(1) : '-'}</td>
                        <td className={`${td} num text-right`}>{dollars(p.salary)}</td>
                        <td className={`${td} num text-right text-text-secondary`}>{baseOf(p) > 0 ? dollars(baseOf(p)) : '-'}</td>
                        <td className={`${td} num text-right font-bold`}>{p.eligible ? cost(p) : '-'}</td>
                        <td className={`${td} num text-right`}>{p.eligible ? yearsLabel(p.years) : '0'}</td>
                        <td className={td}>{p.eligible ? decide(p, 'w-full') : <span className="text-text-secondary">Can&apos;t keep</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
      </div>

      <section className="mt-12">
        <h2 className="heading-3 border-b-[3px] border-divider pb-2">How keeper costs work</h2>
        <ul className="mt-5 grid max-w-[60ch] list-disc gap-2.5 text-pretty pl-5 text-text-secondary marker:text-selected-mark">
          <li>A keeper costs 25% more than this season&apos;s salary or base, whichever is higher, rounded up (Article XI). The minimum is $5, or $3 for kickers.</li>
          <li>Taxi players keep the same salary and don&apos;t count toward the cap. Their keeper years still run down.</li>
          <li>Players can be kept for 3 years. Rookie draft picks get 5, and the rookie season is the first.</li>
          <li>IR players count at half salary in {data.season} (Article XIII) and at full cost in {year}.</li>
          <li>{data.season} cap space leaves out penalties for cut players, so MFL may show less.</li>
        </ul>
      </section>
    </PageShell>
  );
}
