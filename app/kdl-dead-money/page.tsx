'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  Figures, LeagueTitle, LoadFailed, LoadingTable, PageShell, RefreshButton, RefreshFailed, SearchField, SelectField,
  td, tdWrap, th, useApi,
} from '../components/gp/LeaguePage';
import { Button } from '../components/ui/button';
import { DEAD_MONEY_MINIMUMS } from '../../lib/kdl';
import { dollars } from '../../lib/money';

interface CutRow {
  playerCut: string;
  salaryWhenCut: number;
  yearsWhenCut: number;
  salaryCapPenalty: number;
  deadMoney: number;
  timestamp: number;
  cutAt: string;
}
interface FranchiseData { name: string; cuts: CutRow[]; totalDeadMoney: number; totalInSeasonPenalty: number }
interface DeadMoneyData { targetYear: string; newYear: string; franchises: FranchiseData[]; allCuts: CutRow[] }

const ALL = 'all';
const SORTS = {
  dead: (a: FranchiseData, b: FranchiseData) => b.totalDeadMoney - a.totalDeadMoney,
  penalty: (a: FranchiseData, b: FranchiseData) => b.totalInSeasonPenalty - a.totalInSeasonPenalty,
  name: (a: FranchiseData, b: FranchiseData) => a.name.localeCompare(b.name),
};
const sum = (cuts: CutRow[], key: 'deadMoney' | 'salaryCapPenalty') => cuts.reduce((n, c) => n + c[key], 0);
const cutsLabel = (n: number) => `${n} ${n === 1 ? 'cut' : 'cuts'}`;
/** True only when the bylaws' minimum is what set the charge. */
const minimumApplied = (c: CutRow) => Math.ceil(Number(((c.yearsWhenCut - 1) * 0.2 * c.salaryWhenCut).toFixed(4))) < (DEAD_MONEY_MINIMUMS[c.yearsWhenCut] ?? 0);

function cutDate(iso: string) {
  const d = new Date(iso);
  return !iso || isNaN(d.getTime()) ? '-' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function KDLDeadMoneyPage() {
  const { data, error, isLoading, refreshing, refresh } = useApi<DeadMoneyData>('/api/kdl-dead-money');
  const [query, setQuery] = useState('');
  const [team, setTeam] = useState(ALL);
  const [sort, setSort] = useState<keyof typeof SORTS>('dead');
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const q = query.trim().toLowerCase();
  const shown = useMemo(() => {
    const flip = (s: string) => s.replace(/^([^,]+), (\S+)/, '$2 $1');
    return (data?.franchises ?? [])
      .filter((f) => team === ALL || f.name === team)
      .map((f) => ({
        ...f,
        cuts: q && !f.name.toLowerCase().includes(q)
          ? f.cuts.filter((c) => [c.playerCut, flip(c.playerCut)].some((v) => v.toLowerCase().includes(q)))
          : f.cuts,
      }))
      .filter((f) => f.cuts.length > 0)
      .sort(SORTS[sort]);
  }, [data, q, team, sort]);

  if (!data)
    return (
      <PageShell>
        <LeagueTitle code="kdl" title="KDL Dead Money" />
        {isLoading ? <LoadingTable message="Pulling every cut from MFL&hellip;" /> : <LoadFailed what="The dead money" error={error} refreshing={refreshing} onRetry={refresh} />}
      </PageShell>
    );

  const total = (k: 'totalDeadMoney' | 'totalInSeasonPenalty') => data.franchises.reduce((n, f) => n + f[k], 0);
  const narrowed = !!q || team !== ALL;
  const isOpen = (name: string) => open[name] ?? narrowed; // a search or one team opens by itself
  const allOpen = shown.every((f) => isOpen(f.name));

  return (
    <PageShell>
      <LeagueTitle code="kdl" title={`${data.newYear} KDL Dead Money`} />
      <RefreshFailed error={error} what="this is the last list that loaded" />
      <p className="mt-5 max-w-[56ch] text-pretty text-text-secondary">
        What players cut in {data.targetYear} cost each team at the start of {data.newYear}, on top of the penalty charged when they were cut.
      </p>
      <div className="mt-5">
        <Figures items={[
          { label: `${data.newYear} dead money`, value: dollars(total('totalDeadMoney')) },
          { label: `${data.targetYear} penalties`, value: dollars(total('totalInSeasonPenalty')) },
          { label: 'Players cut', value: data.allCuts.length },
          { label: 'Teams with dead money', value: data.franchises.filter((f) => f.totalDeadMoney > 0).length },
        ]} />
      </div>

      <div className="mt-6 grid grid-cols-2 items-end gap-3 lg:flex lg:gap-4">
        <div className="lg:w-64">
          <SelectField id="team" label="Team" value={team} onChange={setTeam}>
            <option value={ALL}>All teams</option>
            {data.franchises.map((f) => <option key={f.name} value={f.name}>{f.name.trim()}</option>)}
          </SelectField>
        </div>
        <div className="lg:w-56">
          <SelectField id="sort" label="Sort by" value={sort} onChange={(v) => setSort(v as keyof typeof SORTS)}>
            <option value="dead">Dead money</option>
            <option value="penalty">{data.targetYear} penalties</option>
            <option value="name">Team name</option>
          </SelectField>
        </div>
        <div className="col-span-2 lg:w-60"><SearchField id="player" label="Player or team" placeholder="Find a cut player" value={query} onChange={setQuery} /></div>
        <div className="col-span-2 flex gap-2 lg:ml-auto">
          <RefreshButton refreshing={refreshing} onClick={refresh} />
          <Button variant="outline" disabled={shown.length === 0} onClick={() => setOpen(Object.fromEntries(data.franchises.map((f) => [f.name, !allOpen])))}>{allOpen ? 'Hide cuts' : 'Show all cuts'}</Button>
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="mt-6 border-2 border-input p-6">
          <p className="font-bold">{data.allCuts.length === 0 ? `Nobody has been cut in ${data.targetYear}.` : 'No cuts match.'}</p>
          <p className="mt-1 text-text-secondary">{data.allCuts.length === 0 ? 'Enjoy it while it lasts.' : 'Check the spelling, or show every team.'}</p>
          {data.allCuts.length > 0 && <Button variant="outline" className="mt-4" onClick={() => { setQuery(''); setTeam(ALL); }}>Show all teams</Button>}
        </div>
      ) : (
        <div className="mt-6 border-2 border-input">
          <div aria-hidden className="grid grid-cols-[1fr_auto_1.25rem] gap-3 bg-table-head px-3 py-2.5 text-[0.9375rem] font-bold text-table-head-foreground md:grid-cols-[1fr_10rem_10rem_1.25rem] md:px-4">
            <span>Team</span><span className="hidden text-right md:block">{data.targetYear} penalties</span><span className="text-right">{data.newYear} dead money</span><span />
          </div>
          {shown.map((f, n) => {
            const on = isOpen(f.name);
            const id = `cuts-${n}`;
            const dead = sum(f.cuts, 'deadMoney');
            const penalty = sum(f.cuts, 'salaryCapPenalty');
            return (
              <section key={f.name} aria-label={f.name} className={n ? 'border-t-2 border-input' : ''}>
                <h2 className="font-sans text-base">
                  <button
                    type="button"
                    aria-expanded={on}
                    aria-controls={id}
                    onClick={() => setOpen((o) => ({ ...o, [f.name]: !on }))}
                    className="grid min-h-14 w-full cursor-pointer grid-cols-[1fr_auto_1.25rem] items-center gap-3 px-3 py-2 text-left transition-colors duration-150 hover:bg-surface-raised focus-visible:-outline-offset-2 md:grid-cols-[1fr_10rem_10rem_1.25rem] md:px-4"
                  >
                    <span className="min-w-0">
                      <span className="block break-words text-lg font-bold leading-snug">{f.name}</span>
                      <span className="num block text-[0.9375rem] font-normal text-text-secondary">{cutsLabel(f.cuts.length)}<span className="md:hidden">, {dollars(penalty)} in {data.targetYear}</span></span>
                    </span>
                    <span className="num hidden text-right font-normal text-text-secondary md:block"><span className="sr-only">{data.targetYear} penalties </span>{dollars(penalty)}</span>
                    <span className="num text-right text-xl font-bold"><span className="sr-only">{data.newYear} dead money </span>{dollars(dead)}</span>
                    <ChevronDown size={20} aria-hidden className={`text-link transition-transform duration-150 motion-reduce:transition-none ${on ? 'rotate-180' : ''}`} />
                  </button>
                </h2>
                <div id={id} hidden={!on}>
                  {on && (
                    <>
                      <ul className="border-t border-border bg-card lg:hidden">
                        {f.cuts.map((c, i) => (
                          <li key={`${c.timestamp}-${c.playerCut}`} className={`grid grid-cols-[1fr_auto] gap-x-3 px-3 py-2.5 ${i ? 'border-t border-border' : ''}`}>
                            <span className="min-w-0 break-words font-semibold">{c.playerCut}</span>
                            <span className="num text-right font-bold">{c.deadMoney ? dollars(c.deadMoney) : '$0'}</span>
                            <span className="num col-span-2 text-[0.9375rem] text-text-secondary">
                              {dollars(c.salaryWhenCut)}, {c.yearsWhenCut} {c.yearsWhenCut === 1 ? 'year' : 'years'} left, cut {cutDate(c.cutAt)}
                            </span>
                            <span className="num col-span-2 text-[0.875rem] text-muted-foreground">{dollars(c.salaryCapPenalty)} {data.targetYear} penalty{minimumApplied(c) && ', bylaw minimum applied'}</span>
                          </li>
                        ))}
                      </ul>
                      <table className="hidden w-full border-collapse border-t border-border bg-card lg:table">
                        <thead>
                          <tr className="text-text-secondary">
                            <th scope="col" className={`${th} text-left`}>Player</th>
                            <th scope="col" className={`${th} text-left`}>Cut</th>
                            <th scope="col" className={`${th} text-right`}>Salary</th>
                            <th scope="col" className={`${th} text-right`}>Years left</th>
                            <th scope="col" className={`${th} text-right`}>{data.targetYear} penalty</th>
                            <th scope="col" className={`${th} text-right`}>{data.newYear} dead money</th>
                          </tr>
                        </thead>
                        <tbody>
                          {f.cuts.map((c) => (
                            <tr key={`${c.timestamp}-${c.playerCut}`} className="border-t border-border">
                              <th scope="row" className={`${tdWrap} text-left font-semibold`}>{c.playerCut}</th>
                              <td className={`${td} text-text-secondary`}>{cutDate(c.cutAt)}</td>
                              <td className={`${td} num text-right`}>{dollars(c.salaryWhenCut)}</td>
                              <td className={`${td} num text-right`}>{c.yearsWhenCut}</td>
                              <td className={`${td} num text-right text-text-secondary`}>{dollars(c.salaryCapPenalty)}</td>
                              <td className={`${td} num text-right font-bold`}>{minimumApplied(c) && <span className="mr-2 text-[0.875rem] font-normal text-muted-foreground">minimum</span>}{dollars(c.deadMoney)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <section className="mt-12">
        <h2 className="heading-3 border-b-[3px] border-divider pb-2">How it works</h2>
        <ul className="mt-5 grid max-w-[56ch] list-disc gap-2.5 text-pretty pl-5 text-text-secondary marker:text-selected-mark">
          <li>Dead money is 20% of the player&apos;s salary for each year left after this one, rounded up to the next dollar (Article XIX).</li>
          <li>There&apos;s a minimum: {Object.entries(DEAD_MONEY_MINIMUMS).map(([y, m]) => `$${m} with ${y} years left`).join(', ')}.</li>
          <li>Players cut in the last year of a contract leave no dead money.</li>
          <li>The {data.targetYear} penalty is separate and is charged the moment a player is cut.</li>
        </ul>
      </section>
    </PageShell>
  );
}
