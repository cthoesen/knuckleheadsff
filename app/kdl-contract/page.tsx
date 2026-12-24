'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, Clock } from 'lucide-react';
import {
  Figures, LeagueTitle, LoadFailed, LoadingTable, PageShell, RefreshButton, RefreshFailed, SearchField, SelectField,
  ToggleChip, td, tdWrap, th, useApi,
} from '../components/gp/LeaguePage';
import { Button } from '../components/ui/button';
import { SALARY_CAP, TagPlayer, YEARS_CAP, positionGroup, tagCosts, tagGroups } from '../../lib/kdl';
import { dollars } from '../../lib/money';
import { FRANCHISE_ALIASES } from './franchise-aliases';

interface KDLPlayer {
  id: string;
  name: string;
  nflTeam: string;
  position: string;
  franchise: string;
  salary: number;
  contractYear: number;
  contractStatus: string;
  acquired: string; // rookie pick, "4.05"
  isTaxi: boolean;
  isIR: boolean;
}

type Decision = 'franchise' | 'restricted' | 'drop' | '';

interface PlannedPlayer extends KDLPlayer {
  key: string;
  nextYears: number;
  expiring: boolean;
  /** Expiring and not on the taxi squad, so the owner has a call to make. */
  canDecide: boolean;
  franchiseCost: number;
  restrictedCost: number;
}

const ALL = 'all';
const link = 'font-semibold text-link underline underline-offset-4 hover:text-link-hover';

/** Dead money by lower-case team name, with last season's names mapped to this season's. */
function deadMoneyMap(franchises: { name: string; totalDeadMoney: number }[]) {
  const alias = Object.fromEntries(Object.entries(FRANCHISE_ALIASES).map(([a, b]) => [a.toLowerCase(), b.toLowerCase()]));
  return Object.fromEntries(franchises.map((f) => [alias[f.name.toLowerCase()] ?? f.name.toLowerCase(), f.totalDeadMoney]));
}

/**
 * Next season's books for one team. IR players' years count here even though
 * they don't in season: they come off IR before the next auction (Article X).
 */
function teamBooks(players: PlannedPlayer[], deadMoney: number, decisions: Record<string, Decision>) {
  const counted = players.filter((p) => !p.isTaxi);
  const salary = counted.reduce((n, p) => n + p.salary, 0) + deadMoney;
  const years = counted.reduce((n, p) => n + p.nextYears, 0);
  let planned = salary;
  let decided = 0;
  let franchiseTags = 0;
  counted.filter((p) => p.canDecide).forEach((p) => {
    const d = decisions[p.key];
    if (!d) return;
    decided++;
    if (d === 'franchise') franchiseTags++;
    planned += (d === 'franchise' ? p.franchiseCost : d === 'restricted' ? p.restrictedCost : 0) - p.salary;
  });
  return { salary, years, planned, decided, franchiseTags, toDecide: counted.filter((p) => p.canDecide).length };
}

export default function KDLContractPage() {
  const league = useApi<{ season: string; players: KDLPlayer[] }>('/api/kdl-league-data');
  const tags = useApi<{ season: number; players: TagPlayer[] }>('/api/kdl-tag-data');
  const dead = useApi<{ franchises: { name: string; totalDeadMoney: number }[] }>('/api/kdl-dead-money');
  const [query, setQuery] = useState('');
  const [team, setTeam] = useState(ALL);
  const [expiringOnly, setExpiringOnly] = useState(false);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});

  const teams = useMemo(() => {
    const groups = Object.fromEntries(tagGroups(tags.data?.players ?? []).map((g) => [g.code, g]));
    const map = new Map<string, PlannedPlayer[]>();
    (league.data?.players ?? []).forEach((p) => {
      const nextYears = Math.max(0, (p.contractYear || 0) - 1);
      const cost = tagCosts(groups[positionGroup(p.position)], p.salary || 0);
      if (!map.has(p.franchise)) map.set(p.franchise, []);
      map.get(p.franchise)!.push({
        ...p, key: `${p.franchise}-${p.id}`, nextYears, expiring: nextYears === 0, canDecide: nextYears === 0 && !p.isTaxi,
        franchiseCost: cost.franchise, restrictedCost: cost.restricted,
      });
    });
    return [...map.entries()].map(([name, players]) => ({ name, players }));
  }, [league.data, tags.data]);
  const deadMoney = useMemo(() => deadMoneyMap(dead.data?.franchises ?? []), [dead.data]);

  const loading = league.isLoading || tags.isLoading || dead.isLoading;
  const refreshing = league.refreshing || tags.refreshing || dead.refreshing;
  const refresh = () => { league.refresh(); tags.refresh(); dead.refresh(); };

  if (loading || !league.data || !tags.data)
    return (
      <PageShell>
        <LeagueTitle code="kdl" title="KDL Season Planner" />
        {loading ? <LoadingTable message="Pulling every contract from MFL&hellip;" /> : <LoadFailed what="The contracts" error={league.error ?? tags.error} refreshing={refreshing} onRetry={refresh} />}
      </PageShell>
    );

  const season = Number(league.data.season);
  const year = season + 1;
  const q = query.trim().toLowerCase();
  const matches = (p: PlannedPlayer) => {
    if (expiringOnly && !p.canDecide) return false;
    if (!q) return true;
    const flipped = p.name.split(', ').reverse().join(' ');
    return [p.name, flipped, p.contractStatus].some((v) => v.toLowerCase().includes(q)) || p.acquired === q;
  };
  const shown = teams
    .filter((t) => team === ALL || t.name === team)
    .map((t) => ({ ...t, visible: t.players.filter(matches) }))
    .filter((t) => t.visible.length > 0);

  const decide = (p: PlannedPlayer, className = '') => (
    <select
      aria-label={`Your call on ${p.name}`}
      value={decisions[p.key] ?? ''}
      onChange={(e) => setDecisions((d) => ({ ...d, [p.key]: e.target.value as Decision }))}
      className={`h-11 cursor-pointer border-2 bg-card px-2 font-semibold ${decisions[p.key] ? 'border-wheat' : 'border-input'} ${className}`}
    >
      <option value="">Undecided</option>
      <option value="franchise">Franchise, {dollars(p.franchiseCost)}</option>
      <option value="restricted">Restricted, {dollars(p.restrictedCost)}</option>
      <option value="drop">Let go, $0</option>
    </select>
  );
  const expires = (p: PlannedPlayer) =>
    p.canDecide ? <span className="inline-flex items-center gap-1.5 font-bold text-projected"><Clock size={15} aria-hidden /> Expiring</span> : null;
  const notes = (p: PlannedPlayer) =>
    [p.isTaxi && 'Taxi', p.isIR && 'IR', p.contractStatus, p.acquired && `Pick ${p.acquired}`].filter(Boolean).join(', ');

  return (
    <PageShell>
      <LeagueTitle code="kdl" title={`${year} KDL Season Planner`} teams={teams.length} />
      <RefreshFailed error={league.error ?? tags.error} what="these are the last contracts that loaded" />
      {!dead.data && (
        <p role="alert" className="mt-4 flex items-start gap-2 font-semibold text-destructive-text">
          <AlertTriangle size={18} aria-hidden className="mt-0.5 shrink-0" /> Dead money didn&apos;t load, so every team&apos;s cap space looks better than it is. Refresh to try again.
        </p>
      )}
      {tags.data.season < season && (
        <p className="mt-4 flex items-start gap-2 border-2 border-warning p-4">
          <AlertTriangle size={18} aria-hidden className="mt-0.5 shrink-0 text-warning" />
          Tag costs still use {tags.data.season} week 12 salaries. They update after week 12 of the {season} season.
        </p>
      )}

      <div className="mt-6 grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:flex lg:gap-4">
        <div className="lg:w-64">
          <SelectField id="team" label="Team" value={team} onChange={setTeam}>
            <option value={ALL}>All teams</option>
            {teams.map((t) => <option key={t.name} value={t.name}>{t.name.trim()}</option>)}
          </SelectField>
        </div>
        <div className="lg:w-64"><SearchField id="player" label="Player" placeholder="Name, R26 or pick 4.05" value={query} onChange={setQuery} /></div>
        <div className="flex gap-2 sm:col-span-2">
          <div role="group" aria-label="Show players" className="flex gap-2">
            <ToggleChip on={!expiringOnly} onClick={() => setExpiringOnly(false)}>All</ToggleChip>
            <ToggleChip on={expiringOnly} onClick={() => setExpiringOnly(true)}>Expiring</ToggleChip>
          </div>
          <RefreshButton refreshing={refreshing} onClick={refresh} />
        </div>
      </div>
      <p className="mt-3 max-w-[70ch] text-pretty text-[0.9375rem] text-text-secondary">
        Pick a tag for each expiring player to see your {year} cap space. Your choices stay on this page only and reset when you
        leave. Position averages are on the <a href="/kdl-tags" className={link}>tag prices</a> page.
      </p>

      {shown.length === 0 && (
        <div className="mt-6 border-2 border-input p-6">
          <p className="font-bold">No players match.</p>
          <p className="mt-1 text-text-secondary">Try a different name, or show every team and contract.</p>
          <Button variant="outline" className="mt-4" onClick={() => { setQuery(''); setTeam(ALL); setExpiringOnly(false); }}>Show all players</Button>
        </div>
      )}

      <div className="mt-8 grid gap-12">
        {shown.map((t) => {
          const dm = deadMoney[t.name.toLowerCase()] ?? 0;
          const b = teamBooks(t.players, dm, decisions);
          const space = SALARY_CAP - b.salary;
          const plannedSpace = SALARY_CAP - b.planned;
          const yearsSpace = YEARS_CAP - b.years;
          const over = (n: number, words: string) => (n < 0 ? `Over the cap. ${words}` : words);
          return (
            <section key={t.name} aria-label={t.name}>
              <h2 className="heading-3 mb-3 break-words">{t.name}</h2>
              <Figures items={[
                { label: 'Cap space', value: dollars(space), bad: space < 0, note: over(space, `${dollars(b.salary)} of ${dollars(SALARY_CAP)}`) },
                { label: 'After your tags', value: b.decided ? dollars(plannedSpace) : '-', bad: b.decided > 0 && plannedSpace < 0, note: b.decided ? over(plannedSpace, `${b.decided} of ${b.toDecide} decided`) : `${b.toDecide} to decide` },
                { label: `${year} years space`, value: yearsSpace, bad: yearsSpace < 0, note: over(yearsSpace, `${b.years} of ${YEARS_CAP} years`) },
                { label: `${year} dead money`, value: dollars(dm), note: `From ${season} cuts` },
              ]} />
              {b.franchiseTags > 1 && (
                <p role="alert" className="mt-3 flex items-start gap-2 font-semibold text-warning">
                  <AlertTriangle size={18} aria-hidden className="mt-0.5 shrink-0" /> {b.franchiseTags} franchise tags picked. Each team gets one per season (Article XIII).
                </p>
              )}

              <div className="mt-3 border-2 border-input">
                <ul className="xl:hidden">
                  {t.visible.map((p, i) => (
                    <li key={p.key} className={`px-3 py-2.5 ${i ? 'border-t border-border' : ''}`}>
                      <div className="flex justify-between gap-3">
                        <span className="min-w-0 break-words font-bold">{p.name}</span>
                        <span className="num font-bold">{dollars(p.salary)}</span>
                      </div>
                      <div className="flex flex-wrap justify-between gap-x-3 text-[0.9375rem] text-text-secondary">
                        <span>{p.position} {p.nflTeam}{notes(p) && `, ${notes(p)}`}</span>
                        {expires(p) ?? <span className="num">{p.nextYears} {p.nextYears === 1 ? 'year' : 'years'} in {year}</span>}
                      </div>
                      {p.canDecide && decide(p, 'mt-2 w-full sm:w-64')}
                    </li>
                  ))}
                </ul>
                <table className="hidden w-full table-fixed border-collapse xl:table">
                  <thead className="bg-table-head text-table-head-foreground">
                    <tr>
                      <th scope="col" className={`${th} text-left`}>Player</th>
                      <th scope="col" className={`${th} w-20 text-left`}>Pos</th>
                      <th scope="col" className={`${th} w-20 text-left`}>NFL</th>
                      <th scope="col" className={`${th} w-24 text-right`}>Salary</th>
                      <th scope="col" className={`${th} w-36 text-right`}>{year} years</th>
                      <th scope="col" className={`${th} w-28 text-right`}>Franchise</th>
                      <th scope="col" className={`${th} w-28 text-right`}>Restricted</th>
                      <th scope="col" className={`${th} w-60 text-left`}>Your call</th>
                    </tr>
                  </thead>
                  <tbody>
                    {t.visible.map((p, i) => (
                      <tr key={p.key} className={`${i ? 'border-t border-border' : ''} transition-colors duration-150 hover:bg-surface-raised`}>
                        <th scope="row" className={`${tdWrap} text-left font-semibold`}>
                          {p.name}{notes(p) && <span className="ml-2 text-[0.875rem] font-normal text-muted-foreground">{notes(p)}</span>}
                        </th>
                        <td className={`${td} text-text-secondary`}>{p.position}</td>
                        <td className={`${td} text-text-secondary`}>{p.nflTeam}</td>
                        <td className={`${td} num text-right font-semibold`}>{dollars(p.salary)}</td>
                        <td className={`${td} num text-right`}>{expires(p) ?? p.nextYears}</td>
                        <td className={`${td} num text-right`}>{p.expiring && dollars(p.franchiseCost)}</td>
                        <td className={`${td} num text-right`}>{p.expiring && dollars(p.restrictedCost)}</td>
                        <td className={`${td}`}>{p.canDecide && decide(p, 'w-full')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
      </div>
      <ul className="mt-6 grid max-w-[70ch] list-disc gap-1.5 text-pretty pl-5 text-[0.9375rem] text-text-secondary marker:text-selected-mark">
        <li>Cap space counts every current salary except the taxi squad, plus {year} dead money. Undecided players still count.</li>
        <li>Players on IR count toward {year} years, because they come off IR before next season.</li>
      </ul>
    </PageShell>
  );
}
