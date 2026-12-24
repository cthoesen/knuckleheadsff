'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertOctagon, AlertTriangle, ArrowUpDown, Check, ChevronDown, CircleDashed,
  Copy, Lock, Minus, Radio, RefreshCw, Search, Trophy, X,
} from 'lucide-react';
import { LeagueTabs, SiteHeader, SiteTabBar } from '../../components/gp/SiteNav';
import { copyText, formatFetched, toTsv } from '../../components/kff/SheetTools';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';

interface Pick {
  pick: number;
  id: string;
  name: string;
  record: string;
  pct: number;
  pointsFor: number;
  pointsAgainst: number;
  divisionRecord: string;
  seed: number | null;
  status: string;
  set: boolean;
  range: [number, number] | null;
  tiebreak: string | null;
}

interface Side { id: string | null; name: string; seed: number | null; score: number | null }
interface Game {
  key: string;
  week: number;
  label: string;
  status: 'final' | 'live' | 'upcoming';
  projected: boolean;
  home: Side;
  away: Side;
  winnerId: string | null;
}

interface DraftOrderData {
  league: string;
  leagueName: string;
  season: string;
  draftName: string;
  phase: 'regular' | 'playoffs' | 'final';
  regularSeasonWeeks: number;
  weeksPlayed: number;
  playoffWeeks: number[];
  live: boolean;
  seedingWarnings: string[];
  rules: string[];
  picks: Pick[];
  games: Game[];
  fetchedAt: string;
}

const LEAGUES: Record<string, string> = {
  kkl: 'Knuckleheads Keeper League',
  kdl: 'Knuckleheads Dynasty League',
  mmh: 'Monday Morning Hangover',
  bsb: 'Blood, Sweat, and Beers',
};
const pts = (n: number) => n.toFixed(2); // plain, for Excel
const show = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function statusLine(d: DraftOrderData) {
  const next = Number(d.season) + 1;
  if (d.phase === 'regular') {
    return `Projected from the standings after week ${d.weeksPlayed}: the playoff field and bracket follow the bylaws' seeding, with the better seed winning every game. Updates as games are played.`;
  }
  if (d.phase === 'playoffs') {
    return d.live
      ? 'Playoff games in progress. The order follows the current leaders and updates every two minutes.'
      : 'Playoffs under way. Picks marked set can no longer change; the rest show every pick they can still land on, assuming the better seed wins the games not yet played.';
  }
  return `Final. This is the ${next} ${d.draftName} order.`;
}

// W / L / T go in separate columns — "9-5" pasted into Excel becomes a date.
const wlt = (p: Pick, i: number) => Number(p.record.split('-')[i] ?? 0);
const COPY_COLUMNS: [string, (p: Pick) => string | number][] = [
  ['Pick', (p) => p.pick],
  ['Team', (p) => p.name],
  ['W', (p) => wlt(p, 0)],
  ['L', (p) => wlt(p, 1)],
  ['T', (p) => wlt(p, 2)],
  ['PF', (p) => pts(p.pointsFor)],
  ['PA', (p) => pts(p.pointsAgainst)],
  ['Seed', (p) => p.seed ?? ''],
  ['Status', (p) => p.status],
  ['Set', (p) => (p.set ? 'Yes' : 'No')],
];

type Group = 'dop' | 'set' | 'open';
const GROUP_LABEL: Record<Group, string> = { dop: 'Draft Order Playoffs', set: 'Set', open: 'Still open' };
const isDop = (p: Pick) => p.status.startsWith('Draft Order Playoffs');
const groupOf = (p: Pick): Group => (p.set ? 'set' : isDop(p) ? 'dop' : 'open');

/** Every status gets an icon and words; color is only the third signal. */
function statusStyle(status: string): { icon: typeof Check; className: string } {
  if (status === 'Alive' || status === 'In 3rd-place game') return { icon: Check, className: 'font-bold text-success' };
  if (status === 'Champion') return { icon: Trophy, className: 'font-bold text-projected' };
  if (status === 'Runner-up' || status === '3rd place') return { icon: Trophy, className: 'text-text-secondary' };
  if (status.startsWith('Lost')) return { icon: X, className: 'text-muted-foreground' };
  if (status.startsWith('Missed')) return { icon: Minus, className: 'text-muted-foreground' };
  if (status.startsWith('Draft Order')) return { icon: ArrowUpDown, className: 'text-text-secondary' };
  return { icon: CircleDashed, className: 'text-text-secondary' };
}

function Status({ status }: { status: string }) {
  const { icon: Icon, className } = statusStyle(status);
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Icon size={16} aria-hidden className="shrink-0" />
      <span className="num">{status}</span>
    </span>
  );
}

function CanLand({ p }: { p: Pick }) {
  if (p.set)
    return (
      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
        <Lock size={15} aria-hidden /> Set
      </span>
    );
  return <span className="num">{p.range ? `${p.range[0]}-${p.range[1]}` : '-'}</span>;
}

export default function DraftOrderPage() {
  const code = String(useParams<{ league: string }>().league ?? '').toLowerCase();
  const known = code in LEAGUES;
  const CODE = code.toUpperCase();

  const [data, setData] = useState<DraftOrderData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [copied, setCopied] = useState<'ok' | 'failed' | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Group | 'all'>('all');
  const router = useRouter();

  async function load() {
    try {
      const res = await fetch(`/api/draft-order/${code}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error || 'Failed to load draft order');
      setData(json);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    if (known) load();
    else setIsLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  // Refresh every two minutes while a playoff game is being played.
  const live = !!data?.live;
  useEffect(() => {
    if (!live) return;
    const id = setInterval(load, 120_000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live]);

  const next = data ? Number(data.season) + 1 : null;
  const shell = (children: React.ReactNode) => (
    <>
      <SiteHeader active="tools" league={known ? code : undefined} />
      <main id="main" className="mx-auto max-w-page px-4 pb-28 pt-5 md:px-8 md:pb-16 md:pt-8">{children}</main>
      <SiteTabBar active="tools" league={known ? code : undefined} />
    </>
  );

  if (!known)
    return shell(
      <>
        <h1 className="heading-2">No league called &ldquo;{code}&rdquo;</h1>
        <p className="mt-3 text-text-secondary">There are four. Pick one that exists.</p>
        <ul className="mt-6 grid max-w-xl gap-1">
          {Object.entries(LEAGUES).map(([l, name]) => (
            <li key={l}><a className="inline-block py-2 font-semibold text-link underline underline-offset-4 hover:text-link-hover" href={`/draft-order/${l}`}>{name}</a></li>
          ))}
        </ul>
      </>
    );

  const title = (
    <div className="flex items-center gap-4 md:gap-6">
      <img src={`/images/brand/crests/${code}-logo.svg`} alt="" width={96} height={96} className="size-16 shrink-0 md:size-24" />
      <div>
        <h1 className="heading-1">{next ? `${next} ` : ''}{CODE} Draft Order</h1>
        <p className="mt-1 text-text-secondary">{LEAGUES[code]}{data ? `. ${data.picks.length} teams.` : ''}</p>
      </div>
    </div>
  );

  if (isLoading)
    return shell(
      <>
        {title}
        <div className="mt-6"><LeagueTabs league={code} active="draft-order" /></div>
        <p role="status" className="mt-6 text-text-secondary">Pulling the standings and bracket from MFL&hellip;</p>
        <div aria-hidden className="mt-4 border-2 border-input">
          <div className="h-11 bg-table-head" />
          {Array.from({ length: 12 }, (_, i) => (
            <div key={i} className="flex h-11 items-center gap-6 border-t border-border px-4">
              <span className="h-3 w-5 bg-surface-raised" />
              <span className="h-3 bg-surface-raised" style={{ width: `${28 + ((i * 7) % 18)}%` }} />
            </div>
          ))}
        </div>
      </>
    );

  const retry = () => { setRefreshing(true); load(); };
  const refreshIcon = <RefreshCw aria-hidden className={refreshing ? 'animate-spin motion-reduce:animate-none' : ''} />;

  if (!data)
    return shell(
      <>
        {title}
        <div className="mt-6"><LeagueTabs league={code} active="draft-order" /></div>
        <div role="alert" className="mt-6 border-2 border-destructive-text p-5">
          <p className="flex items-center gap-2 font-bold text-destructive-text"><AlertOctagon size={18} aria-hidden /> The draft order didn&apos;t load.</p>
          <p className="mt-2 text-text-secondary">MFL may be busy. Wait a minute and try again. Details: {error}</p>
          <Button className="mt-4" onClick={retry} disabled={refreshing}>{refreshIcon} Try again</Button>
        </div>
      </>
    );

  const statusLabel = data.phase === 'final' ? 'Final' : data.live ? 'Live' : 'Projected';
  const StatusIcon = data.phase === 'final' ? Lock : data.live ? Radio : CircleDashed;
  const statusColor = data.phase === 'final' ? '' : data.live ? 'text-success' : 'text-projected';
  const weeks = [...new Set(data.games.map((g) => g.week))];
  const showRange = data.phase === 'playoffs';

  const counts = { dop: 0, set: 0, open: 0 } as Record<Group, number>;
  data.picks.forEach((p) => { counts[groupOf(p)]++; });
  const groups = (['dop', 'set', 'open'] as Group[]).filter((g) => counts[g] > 0);
  // A picks list can alternate between set and open (a loser may still move), so
  // rule off the groups only when each one is a single block.
  const runs = data.picks.filter((p, i) => i === 0 || groupOf(p) !== groupOf(data.picks[i - 1])).length;
  const blocks = showRange && runs === groups.length;
  const activeFilter = filter !== 'all' && counts[filter] === 0 ? 'all' : filter;

  const q = query.trim().toLowerCase();
  const rows = data.picks.filter((p) => (activeFilter === 'all' || groupOf(p) === activeFilter) && p.name.toLowerCase().includes(q));
  const rule = (i: number) =>
    i === 0 ? '' : blocks && groupOf(rows[i]) !== groupOf(rows[i - 1]) ? 'border-t-2 border-t-divider' : 'border-t border-t-border';

  async function onCopy() {
    const tsv = toTsv(COPY_COLUMNS.map(([h]) => h), data!.picks.map((p) => COPY_COLUMNS.map(([, f]) => f(p))));
    setCopied((await copyText(tsv)) ? 'ok' : 'failed');
    setTimeout(() => setCopied(null), 2500);
  }

  const explainer = (
    <p className="max-w-[56ch] text-pretty text-text-secondary">
      {statusLine(data)}
      {code === 'bsb' && data.phase === 'playoffs' && ' Picks 1-8 follow the current Draft Order Playoffs totals and stay open until week 17 is final.'}
    </p>
  );

  const facts = [
    { label: 'Status', value: <span className={`inline-flex items-center gap-1.5 ${statusColor}`}><StatusIcon size={15} aria-hidden />{statusLabel}</span> },
    { label: 'Season', value: data.season },
    { label: 'Pulled from MFL', value: formatFetched(data.fetchedAt) },
  ];
  const th = 'h-11 px-3 xl:px-4 text-[0.9375rem] font-bold whitespace-nowrap';
  const tdWrap = 'h-11 px-3 py-1.5 xl:px-4'; // text that may wrap
  const td = `${tdWrap} whitespace-nowrap`;

  return shell(
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        {title}
        <dl className="grid w-full grid-cols-[auto_auto_1fr] border-2 border-input sm:w-auto">
          {facts.map((f, i) => (
            <div key={f.label} className={`px-2 py-2 min-[360px]:px-3 md:px-5 ${i ? 'border-l-2 border-input' : ''}`}>
              <dt className="text-[0.8125rem] text-text-secondary">{f.label}</dt>
              <dd className="num text-[0.9375rem] font-bold md:text-base">{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-5"><LeagueTabs league={code} active="draft-order" /></div>

      <div className="mt-5 hidden md:block">{explainer}</div>

      {error && (
        <p role="alert" className="mt-4 flex items-start gap-2 font-semibold text-destructive-text">
          <AlertOctagon size={18} aria-hidden className="mt-0.5 shrink-0" />
          The refresh failed, so this is the order from {formatFetched(data.fetchedAt)}. {error}
        </p>
      )}

      {data.seedingWarnings.length > 0 && (
        <div role="alert" className="mt-5 flex gap-3 border-2 border-warning p-4">
          <AlertTriangle size={20} aria-hidden className="mt-0.5 shrink-0 text-warning" />
          <div>
            <p className="font-bold">MFL&apos;s bracket seeding differs from the bylaws.</p>
            <ul className="mt-1 list-disc pl-5">{data.seedingWarnings.map((w) => <li key={w}>{w}</li>)}</ul>
            <p className="mt-1 text-text-secondary">Seeds below follow the bylaws; game results follow the matchups MFL actually plays.</p>
          </div>
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 items-end gap-3 md:flex md:gap-4">
        <div className="md:w-60">
          <label htmlFor="league" className="mb-1 block text-[0.875rem] font-semibold text-text-secondary">League</label>
          <div className="relative">
            <select
              id="league"
              value={code}
              onChange={(e) => router.push(`/draft-order/${e.target.value}`)}
              className="h-11 w-full cursor-pointer appearance-none border-2 border-input bg-card pl-3 pr-9 font-semibold"
            >
              {Object.keys(LEAGUES).map((l) => <option key={l} value={l}>{l.toUpperCase()}</option>)}
            </select>
            <ChevronDown size={18} aria-hidden className="pointer-events-none absolute right-3 top-3.5" />
          </div>
        </div>
        <div className="md:w-72">
          <label htmlFor="team" className="mb-1 block text-[0.875rem] font-semibold text-text-secondary">Team</label>
          <div className="relative">
            <Search size={17} aria-hidden className="pointer-events-none absolute left-3 top-3.5 text-muted-foreground" />
            <Input id="team" type="search" autoComplete="off" placeholder="Find a team" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
          </div>
        </div>
        <div className="col-span-2 grid grid-cols-[auto_1fr] gap-3 md:ml-auto md:flex">
          <Button variant="outline" onClick={retry} disabled={refreshing} className="max-[359px]:px-3">{refreshIcon} Refresh</Button>
          <Button onClick={onCopy} className="max-[359px]:px-3 md:min-w-44">
            {copied === 'ok' ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copied === 'ok' ? 'Copied' : copied === 'failed' ? 'Copy failed' : 'Copy for Excel'}
          </Button>
        </div>
      </div>
      <p role="status" className="sr-only">
        {copied === 'ok' ? 'Draft order copied.' : copied === 'failed' ? 'Your browser blocked the copy.' : q || activeFilter !== 'all' ? `${rows.length} teams shown.` : ''}
      </p>

      {showRange && groups.length > 1 && (
        <div role="group" aria-label="Filter picks" className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:flex-wrap md:px-0">
          {(['all', ...groups] as const).map((g) => {
            const on = activeFilter === g;
            return (
              <button
                key={g}
                type="button"
                aria-pressed={on}
                onClick={() => setFilter(g)}
                className={`flex h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border-2 px-3.5 text-[0.9375rem] font-bold transition-colors duration-150 ${on ? 'border-wheat bg-practice-olive text-white' : 'border-input hover:bg-surface-raised'}`}
              >
                {on && <Check size={16} aria-hidden />}
                {g === 'all' ? 'All' : GROUP_LABEL[g]}
                <span className="num font-normal">{g === 'all' ? data.picks.length : counts[g]}</span>
              </button>
            );
          })}
        </div>
      )}

      <section aria-label="Draft order" className="mt-5 border-2 border-input">
        {rows.length === 0 ? (
          <div className="p-6">
            <p className="font-bold">No team matches that.</p>
            <p className="mt-1 text-text-secondary">Check the spelling, or that they&apos;re in this league.</p>
            <Button variant="outline" className="mt-4" onClick={() => { setQuery(''); setFilter('all'); }}>Show all teams</Button>
          </div>
        ) : (
          <>
            {/* Phones: pick, team, status and range first; the rest on a second line. */}
            <div aria-hidden className="grid grid-cols-[2rem_1fr_auto] gap-x-3 bg-table-head px-3 py-2 text-[0.875rem] font-bold text-table-head-foreground lg:hidden">
              <span className="text-right">Pick</span><span>Team</span>{showRange && <span>Can land</span>}
            </div>
            <ol className="lg:hidden">
              {rows.map((p, i) => (
                <li key={p.id} value={p.pick} className={`grid grid-cols-[2rem_1fr_auto] gap-x-3 px-3 py-2.5 ${rule(i)}`}>
                  <span className="num text-right text-lg font-bold leading-6">{p.pick}</span>
                  <span className="min-w-0 break-words font-bold leading-6">{p.name}</span>
                  {showRange && (
                    <span className="text-right leading-6">
                      <span className="sr-only">Can land: </span><CanLand p={p} />
                    </span>
                  )}
                  <span className="col-span-2 col-start-2 mt-0.5 text-[0.9375rem]"><Status status={p.status} /></span>
                  <span className="num col-span-2 col-start-2 mt-0.5 text-[0.875rem] text-muted-foreground">
                    {p.record}, {show(p.pointsFor)} PF{p.seed ? `, seed ${p.seed}` : ''}
                    {p.tiebreak && <span className="block">Picks first on {p.tiebreak}</span>}
                  </span>
                </li>
              ))}
            </ol>

            <table className="hidden w-full border-collapse lg:table">
              <thead className="bg-table-head text-table-head-foreground">
                <tr>
                  <th scope="col" className={`${th} w-20 text-right`}>Pick</th>
                  <th scope="col" className={`${th} text-left`}>Team</th>
                  <th scope="col" className={`${th} text-right`}>Record</th>
                  <th scope="col" className={`${th} text-right`}>PF</th>
                  <th scope="col" className={`${th} text-right`}>PA</th>
                  <th scope="col" className={`${th} text-right`}>Seed</th>
                  <th scope="col" className={`${th} text-left`}>Status</th>
                  {showRange && <th scope="col" className={`${th} text-left`}>Can land</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((p, i) => (
                  <tr key={p.id} className={`${rule(i)} transition-colors duration-150 hover:bg-surface-raised`}>
                    <td className={`${td} num text-right font-bold`}>{p.pick}</td>
                    <th scope="row" className={`${tdWrap} text-left font-semibold`}>
                      {p.name}
                      {p.tiebreak && <span className="block text-[0.8125rem] font-normal text-muted-foreground">picks first on {p.tiebreak}</span>}
                    </th>
                    <td className={`${td} num text-right`}>{p.record}</td>
                    <td className={`${td} num text-right`}>{show(p.pointsFor)}</td>
                    <td className={`${td} num text-right text-text-secondary`}>{show(p.pointsAgainst)}</td>
                    <td className={`${td} num text-right text-text-secondary`}>{p.seed ?? '-'}</td>
                    <td className={tdWrap}><Status status={p.status} /></td>
                    {showRange && <td className={td}><CanLand p={p} /></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </section>
      {/* On phones the picks come first and the explanation follows them. */}
      <div className="mt-4 md:hidden">{explainer}</div>
      <p className="mt-3 text-[0.875rem] text-muted-foreground">
        Shows where each team&apos;s own pick lands. Traded picks aren&apos;t reflected.
        {code === 'bsb' && (
          <>
            {' '}Week-by-week scores for picks 1-8 are on the{' '}
            <a href="/bsb-draft-order" className="font-semibold text-link underline underline-offset-4 hover:text-link-hover">Draft Order Playoffs</a> page.
          </>
        )}
      </p>

      <div className="mt-12 grid gap-10 lg:grid-cols-[3fr_2fr]">
        <section>
          <h2 className="heading-3 border-b-[3px] border-divider pb-2">{data.phase === 'regular' ? 'Projected bracket' : 'Playoff bracket'}</h2>
          {weeks.map((w) => {
            const games = data.games.filter((g) => g.week === w);
            const main = games.find((g) => g.label !== '3rd-place game') ?? games[0];
            return (
              <div key={w} className="mt-5">
                <h3 className="font-sans text-base font-bold">
                  Week {w}: {main.label}{games.some((g) => g !== main && g.label === '3rd-place game') ? ' and 3rd place' : ''}
                </h3>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">{games.map((g) => <GameRow key={g.key} g={g} />)}</div>
              </div>
            );
          })}
        </section>

        <section>
          <h2 className="heading-3 border-b-[3px] border-divider pb-2">How it works</h2>
          <ul className="mt-5 grid max-w-[56ch] list-disc text-pretty gap-2.5 pl-5 text-text-secondary marker:text-selected-mark">
            {data.rules.map((r) => <li key={r}>{r}</li>)}
            <li>Records are regular season only (weeks 1-{data.regularSeasonWeeks}).</li>
          </ul>
        </section>
      </div>
    </>
  );
}

function GameRow({ g }: { g: Game }) {
  const side = (s: Side) => {
    const won = g.winnerId != null && s.id === g.winnerId;
    return (
      <div className={`flex items-baseline gap-2.5 ${won ? 'font-bold' : 'text-text-secondary'}`}>
        <span className="num w-4 shrink-0 text-right text-[0.8125rem] text-muted-foreground">{s.seed ?? ''}</span>
        <span className="min-w-0 flex-1 break-words">{s.name}{won && <span className="sr-only"> ({g.projected ? 'projected ' : ''}winner)</span>}</span>
        <span className="num">{s.score != null ? s.score.toFixed(2) : ''}</span>
      </div>
    );
  };
  const tag = g.status === 'final' ? 'Final' : g.status === 'live' ? 'Live' : 'Projected';
  const color = g.status === 'final' ? 'text-muted-foreground' : g.status === 'live' ? 'text-success' : 'text-projected';
  const Icon = g.status === 'final' ? Check : g.status === 'live' ? Radio : CircleDashed;
  return (
    <div className="border border-border bg-card px-3 py-2.5 text-[0.9375rem]">
      <div className="mb-1 flex justify-between text-[0.8125rem] font-semibold">
        <span className={`inline-flex items-center gap-1.5 ${color}`}><Icon size={13} aria-hidden />{tag}</span>
        {g.label === '3rd-place game' && <span className="text-muted-foreground">3rd-place game</span>}
      </div>
      {side(g.home)}
      {side(g.away)}
    </div>
  );
}
