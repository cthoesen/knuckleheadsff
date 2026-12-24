'use client';

import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, ChevronDown, Equal, Scale, X } from 'lucide-react';
import { LeagueTitle, LoadFailed, LoadingTable, PageShell, SelectField, useApi } from '../components/gp/LeaguePage';
import { SALARY_CAP, YEARS_CAP, dollars } from '../../lib/kdl';
import { SEASON } from '../../lib/leagues';

interface Player {
  id: string;
  name: string;
  position: string;
  nflTeam: string;
  pointsYTD: number;
  pointsAVG: number;
  salary: number;
  contractYear: number;
  rosterStatus: 'ACTIVE' | 'TAXI_SQUAD' | 'INJURED_RESERVE';
}
interface DraftPick { year: string; round: string; originalOwner: string }
interface Franchise { id: string; name: string; players: Player[]; futurePicks: DraftPick[] }

// Estimated weekly points by draft round, for comparing picks with players.
const PICK_VALUES: Record<string, number> = {
  '1': 12, '2': 10, '3': 8, '4': 7, '5': 6, '6': 5, '7': 4, '8': 3.5, '9': 3, '10': 2.5, '11': 2, '12': 1.5, '13': 1, '14': 0.5, '15': 0.5,
};
const pickValue = (p: DraftPick) => PICK_VALUES[p.round] || 1;
const pickKey = (p: DraftPick) => `${p.year}-${p.round}-${p.originalOwner}`;
/** Names the original owner only when the pick came from another team. */
const pickLabel = (p: DraftPick, team: Franchise) =>
  `${p.year} round ${p.round}${p.originalOwner && p.originalOwner !== team.name ? ` (from ${p.originalOwner.trim()})` : ''}`;

const POSITION_ORDER = ['QB', 'RB', 'WR', 'TE', 'PK', 'Def', 'DE', 'DT', 'LB', 'CB', 'S'];
const order = (p: Player) => (POSITION_ORDER.indexOf(p.position) + 100) % 100;
const byPosition = (a: Player, b: Player) => order(a) - order(b) || b.pointsAVG - a.pointsAVG;
const statusLabel = (p: Player) => (p.rosterStatus === 'TAXI_SQUAD' ? 'Taxi' : p.rosterStatus === 'INJURED_RESERVE' ? 'IR' : '');

// Articles X and XI: taxi counts toward neither cap; IR counts for salary, not years.
const capSalary = (p: Player) => (p.rosterStatus === 'TAXI_SQUAD' ? 0 : p.salary);
const capYears = (p: Player) => (p.rosterStatus === 'ACTIVE' ? p.contractYear : 0);
const total = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((n, x) => n + f(x), 0);

interface Side { team: string; players: Set<string>; picks: Set<string> }
const EMPTY: Side = { team: '', players: new Set(), picks: new Set() };
const toggled = (s: Set<string>, k: string) => { const n = new Set(s); if (!n.delete(k)) n.add(k); return n; };

function offer(f: Franchise, s: Side) {
  const players = f.players.filter((p) => s.players.has(p.id)).sort(byPosition);
  const picks = f.futurePicks.filter((p) => s.picks.has(pickKey(p)));
  return { players, picks, count: players.length + picks.length, value: total(players, (p) => p.pointsAVG) + total(picks, pickValue) };
}
type Offer = ReturnType<typeof offer>;

/** Caps before and after. Arriving players join the active roster, so they count in full. */
function capImpact(f: Franchise, gives: Offer, gets: Offer) {
  const salary = total(f.players, capSalary);
  const years = total(f.players, capYears);
  return {
    salary, years,
    salaryAfter: salary - total(gives.players, capSalary) + total(gets.players, (p) => p.salary),
    yearsAfter: years - total(gives.players, capYears) + total(gets.players, (p) => p.contractYear),
  };
}

export default function KDLTradePage() {
  const { data, error, isLoading, refreshing, refresh } = useApi<{ franchises: Franchise[] }>('/api/kdl-trade-data');
  const [a, setA] = useState<Side>(EMPTY);
  const [b, setB] = useState<Side>(EMPTY);
  const franchises = useMemo(() => [...(data?.franchises ?? [])].sort((x, y) => x.name.localeCompare(y.name)), [data]);

  if (!data)
    return (
      <PageShell>
        <LeagueTitle code="kdl" title="KDL Trade Analyzer" />
        {isLoading ? <LoadingTable message="Pulling rosters and draft picks from MFL&hellip;" /> : <LoadFailed what="The rosters" error={error} refreshing={refreshing} onRetry={refresh} />}
      </PageShell>
    );

  const teamA = franchises.find((f) => f.id === a.team);
  const teamB = franchises.find((f) => f.id === b.team);
  const sides = [
    { side: a, set: setA, other: b, label: 'First team', id: 'team-a' },
    { side: b, set: setB, other: a, label: 'Second team', id: 'team-b' },
  ];

  return (
    <PageShell>
      <LeagueTitle code="kdl" title="KDL Trade Analyzer" />
      <div className="mt-6 grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-end md:gap-5">
        {sides.map((s, i) => (
          <React.Fragment key={s.id}>
            {i === 1 && <ArrowLeftRight size={22} aria-hidden className="mb-2.5 hidden text-link md:block" />}
            <SelectField id={s.id} label={s.label} value={s.side.team} onChange={(team) => s.set({ ...EMPTY, team })}>
              <option value="">Choose a team</option>
              {franchises.filter((f) => f.id !== s.other.team).map((f) => <option key={f.id} value={f.id}>{f.name.trim()}</option>)}
            </SelectField>
          </React.Fragment>
        ))}
      </div>

      {teamA && teamB ? (
        <>
          <div className="mt-8 grid gap-8 lg:grid-cols-2">
            <TeamPanel team={teamA} side={a} onChange={setA} />
            <TeamPanel team={teamB} side={b} onChange={setB} />
          </div>
          <Analysis a={teamA} b={teamB} offerA={offer(teamA, a)} offerB={offer(teamB, b)} />
        </>
      ) : (
        <div className="mt-8 border-2 border-input p-6">
          <h2 className="heading-4">Pick two teams to start.</h2>
          <p className="mt-2 max-w-[56ch] text-text-secondary">Then check off the players and picks each side gives up. You&apos;ll see how the value compares and whether both teams stay under the salary and years caps.</p>
        </div>
      )}
    </PageShell>
  );
}

function TeamPanel({ team, side, onChange }: { team: Franchise; side: Side; onChange: (s: Side) => void }) {
  const [showPicks, setShowPicks] = useState(false);
  const players = useMemo(() => [...team.players].sort(byPosition), [team]);
  const { players: chosen, picks } = offer(team, side);
  const togglePlayer = (id: string) => onChange({ ...side, players: toggled(side.players, id) });
  const togglePick = (k: string) => onChange({ ...side, picks: toggled(side.picks, k) });
  const chip = 'inline-flex min-h-11 cursor-pointer items-center gap-2 border-2 border-wheat bg-practice-olive px-3 py-1.5 text-left text-[0.9375rem] font-semibold text-white';
  const row = 'grid cursor-pointer grid-cols-[1.25rem_1fr_3.25rem_2.25rem_3rem] items-center gap-x-2 px-3 py-2 md:gap-x-3 md:px-4';

  return (
    <section aria-label={team.name} className="min-w-0">
      <h2 className="heading-4 break-words">{team.name} gives up</h2>
      <div className="mt-3 flex min-h-11 flex-wrap items-center gap-2">
        {chosen.length + picks.length === 0 && <p className="text-text-secondary">Nothing yet.</p>}
        {chosen.map((p) => (
          <button key={p.id} type="button" className={chip} onClick={() => togglePlayer(p.id)}><span className="sr-only">Remove </span>{p.name}<X size={15} aria-hidden className="shrink-0" /></button>
        ))}
        {picks.map((p) => (
          <button key={pickKey(p)} type="button" className={chip} onClick={() => togglePick(pickKey(p))}><span className="sr-only">Remove </span>{pickLabel(p, team)}<X size={15} aria-hidden className="shrink-0" /></button>
        ))}
      </div>

      <div className="mt-3 border-2 border-input">
        <div aria-hidden className={`${row} cursor-default bg-table-head text-[0.875rem] font-bold text-table-head-foreground`}>
          <span /><span>Player</span><span className="text-right">Salary</span><span className="text-right">Yrs</span><span className="text-right">Avg</span>
        </div>
        <ul className="relative max-h-[28rem] overflow-y-auto overscroll-contain">
          {players.map((p, i) => {
            const on = side.players.has(p.id);
            return (
              <li key={p.id} className={i ? 'border-t border-border' : ''}>
                <label className={`${row} transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-ring ${on ? 'bg-practice-olive text-white' : 'hover:bg-surface-raised'}`}>
                  <input type="checkbox" checked={on} onChange={() => togglePlayer(p.id)} className="sr-only" />
                  <span aria-hidden className={`grid size-5 place-items-center border-2 ${on ? 'border-wheat' : 'border-input'}`}>{on && <Check size={14} strokeWidth={3} />}</span>
                  <span className="min-w-0">
                    <span className="block break-words font-semibold leading-snug">{p.name}</span>
                    <span className={`block text-[0.875rem] ${on ? '' : 'text-text-secondary'}`}>{p.position} {p.nflTeam}{statusLabel(p) && `, ${statusLabel(p)}`}</span>
                  </span>
                  <span className="num text-right"><span className="sr-only">, salary </span>{dollars(p.salary)}</span>
                  <span className="num text-right"><span className="sr-only">, years </span>{p.contractYear}</span>
                  <span className="num text-right font-semibold"><span className="sr-only">, average </span>{p.pointsAVG.toFixed(1)}</span>
                </label>
              </li>
            );
          })}
        </ul>
        <button type="button" aria-expanded={showPicks} onClick={() => setShowPicks((v) => !v)} className="flex h-12 w-full cursor-pointer items-center justify-between border-t-2 border-input px-3 font-bold transition-colors duration-150 hover:bg-surface-raised focus-visible:-outline-offset-2 md:px-4">
          <span>Draft picks <span className="num font-normal text-text-secondary">{team.futurePicks.length}</span></span>
          <ChevronDown size={20} aria-hidden className={`text-link transition-transform duration-150 motion-reduce:transition-none ${showPicks ? 'rotate-180' : ''}`} />
        </button>
        {showPicks && (
          <div className="flex flex-wrap gap-2 border-t border-border p-3 md:p-4">
            {team.futurePicks.length === 0 && <p className="text-text-secondary">No future picks.</p>}
            {team.futurePicks.map((p) => {
              const k = pickKey(p);
              const on = side.picks.has(k);
              return (
                <button key={k} type="button" aria-pressed={on} onClick={() => togglePick(k)} className={on ? chip : 'inline-flex min-h-11 cursor-pointer items-center border-2 border-input px-3 py-1.5 text-left text-[0.9375rem] font-semibold transition-colors duration-150 hover:bg-surface-raised'}>
                  {on && <Check size={15} aria-hidden className="shrink-0" />}{pickLabel(p, team)}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function Analysis({ a, b, offerA, offerB }: { a: Franchise; b: Franchise; offerA: Offer; offerB: Offer }) {
  if (offerA.count + offerB.count === 0) return null;
  const sum = offerA.value + offerB.value;
  const share = sum > 0 ? (offerA.value / sum) * 100 : 50; // share of the value team A gives up
  const winner = (share > 50 ? b : a).name.trim(); // gets more than it gives
  const verdict = share >= 40 && share <= 60 ? 'Balanced' : share >= 30 && share <= 70 ? `Slight edge to ${winner}` : `Lopsided toward ${winner}`;
  const Icon = verdict === 'Balanced' ? Equal : Scale;

  return (
    <section aria-labelledby="analysis" className="mt-12">
      <h2 id="analysis" className="heading-3 border-b-[3px] border-divider pb-2">Trade analysis</h2>
      <p role="status" className="mt-5 flex items-center gap-2.5 text-xl font-bold"><Icon size={22} aria-hidden className="shrink-0 text-projected" /> {verdict}</p>
      <div aria-hidden className="mt-3 flex h-5 border-2 border-input">
        <div className="bg-wheat transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${share}%` }} />
        <div className="flex-1 bg-practice-olive" />
      </div>
      <div className="num mt-2 flex justify-between gap-6 text-[0.9375rem] text-text-secondary">
        <span>{a.name.trim()} gives {share.toFixed(1)}%</span>
        <span className="text-right">{b.name.trim()} gives {(100 - share).toFixed(1)}%</span>
      </div>
      <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-8">
        <Summary team={a} gives={offerA} gets={offerB} />
        <Summary team={b} gives={offerB} gets={offerA} />
      </div>
      <p className="mt-8 max-w-[70ch] text-pretty text-[0.9375rem] text-text-secondary">
        Player value is the {SEASON} weekly scoring average. Pick values are estimates. Cap totals leave out penalties for cut
        players, so check MFL before you agree to anything close.
      </p>
    </section>
  );
}

function Summary({ team, gives, gets }: { team: Franchise; gives: Offer; gets: Offer }) {
  const cap = capImpact(team, gives, gets);
  const cells = 'px-3 py-2 md:px-4';
  const lines = [
    ['Weekly value', gives.value.toFixed(1)],
    ['Season points', total(gives.players, (p) => p.pointsYTD).toFixed(1)],
    ['Salary', dollars(total(gives.players, (p) => p.salary))],
    ['Contract years', total(gives.players, (p) => p.contractYear)],
  ];
  const caps = [
    { label: 'Salary', before: dollars(cap.salary), after: dollars(cap.salaryAfter), over: cap.salaryAfter - SALARY_CAP, overText: dollars(cap.salaryAfter - SALARY_CAP), limit: dollars(SALARY_CAP) },
    { label: 'Years', before: cap.years, after: cap.yearsAfter, over: cap.yearsAfter - YEARS_CAP, overText: String(cap.yearsAfter - YEARS_CAP), limit: String(YEARS_CAP) },
  ];
  return (
    <div className="min-w-0">
      <h3 className="heading-5 break-words">{team.name} gives up</h3>
      <ul className="mt-3 border-2 border-input">
        {gives.count === 0 && <li className={`${cells} text-text-secondary`}>Nothing yet.</li>}
        {gives.players.map((p) => (
          <li key={p.id} className={`${cells} flex justify-between gap-3 border-b border-border`}>
            <span className="min-w-0"><span className="font-semibold">{p.name}</span> <span className="text-[0.9375rem] text-text-secondary">{p.position}, {dollars(p.salary)}, {p.contractYear} yr{statusLabel(p) && `, ${statusLabel(p)}`}</span></span>
            <span className="num font-semibold">{p.pointsAVG.toFixed(1)}</span>
          </li>
        ))}
        {gives.picks.map((p) => (
          <li key={pickKey(p)} className={`${cells} flex justify-between gap-3 border-b border-border`}>
            <span className="min-w-0 font-semibold">{pickLabel(p, team)}</span><span className="num font-semibold"><span className="sr-only">about </span>~{pickValue(p)}</span>
          </li>
        ))}
        {lines.map(([k, v], i) => (
          <li key={k} className={`${cells} flex justify-between gap-3 ${i === 0 ? 'text-lg font-bold' : 'py-1 text-text-secondary md:py-1'}`}><span>{k}</span><span className="num">{v}</span></li>
        ))}
      </ul>
      <table className="mt-4 w-full border-2 border-input">
        <caption className="sr-only">{team.name} caps before and after the trade</caption>
        <thead className="bg-table-head text-[0.9375rem] text-table-head-foreground">
          <tr><th scope="col" className={`${cells} text-left`}>Cap</th><th scope="col" className={`${cells} text-right`}>Before</th><th scope="col" className={`${cells} text-right`}>After</th><th scope="col" className={`${cells} text-right`}>Limit</th></tr>
        </thead>
        <tbody>
          {caps.map((c) => (
            <tr key={c.label} className="border-t border-border align-top">
              <th scope="row" className={`${cells} text-left font-semibold`}>{c.label}</th>
              <td className={`${cells} num text-right text-text-secondary`}>{c.before}</td>
              <td className={`${cells} num text-right font-bold ${c.over > 0 ? 'text-destructive-text' : ''}`}>{c.after}{c.over > 0 && <span className="block text-[0.875rem]">Over by {c.overText}</span>}</td>
              <td className={`${cells} num text-right text-text-secondary`}>{c.limit}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
