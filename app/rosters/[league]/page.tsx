'use client';

import React, { useMemo, useState } from 'react';
import { Download, HeartPulse, Search } from 'lucide-react';
import {
  CopyForExcel, LeagueSelect, LeagueTitle, LoadFailed, LoadingTable, PageShell, RefreshButton, RefreshFailed,
  SelectField, UnknownLeague, td, tdWrap, th, useLeagueCode, useLeagueData,
} from '../../components/gp/LeaguePage';
import { formatFetched, toTsv } from '../../components/kff/SheetTools';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';

type Cell = string | number;

interface Column {
  key: string;
  label: string;
  numeric?: boolean;
}

interface RostersData {
  league: string;
  season: string;
  pointsSeason: string | null;
  fetchedAt: string;
  teams: { id: string; name: string; players: number }[];
  columns: Column[];
  rows: Record<string, Cell>[];
}

type PlayerRow = Record<string, Cell>;

const ALL = 'all';

/**
 * Screen columns. The export keeps every column from the API; here the round
 * and pick share one, "Rookie" sits by the name, and the team is the heading.
 */
const MONEY_KEYS = ['salary', 'contractYear', 'contractStatus', 'contractInfo'];
const drafted = (r: PlayerRow) => (r.draftRound === '' || r.draftRound == null ? '' : `${r.draftRound}.${String(r.draftPick).padStart(2, '0')}`);
const points = (v: Cell) => (v === '' || v == null ? '-' : Number(v).toFixed(2));
const money = (key: string, v: Cell) => (v === '' || v == null ? '' : key === 'salary' ? `$${v}` : String(v));

function Injury({ value }: { value: Cell }) {
  if (!value) return null;
  return <span className="inline-flex items-center gap-1.5 text-projected"><HeartPulse size={15} aria-hidden className="shrink-0" />{value}</span>;
}

export default function RostersPage() {
  const { code, known, CODE } = useLeagueCode();
  const { data, error, isLoading, refreshing, refresh } = useLeagueData<RostersData>('rosters', code, known);
  const [team, setTeam] = useState(ALL);
  const [search, setSearch] = useState('');

  /** What gets copied and downloaded: the chosen team, never the search. */
  const exportRows = useMemo(
    () => (!data ? [] : team === ALL ? data.rows : data.rows.filter((r) => r.franchiseId === team)),
    [data, team]
  );

  const q = search.trim().toLowerCase();
  // Grouped on screen by team; the export stays one flat table.
  const groups = useMemo(() => {
    const map = new Map<string, { name: string; rows: PlayerRow[] }>();
    for (const r of exportRows) {
      // MFL has "Last, First"; let people type it either way.
      const flipped = String(r.player).split(', ').reverse().join(' ');
      if (q && ![r.player, flipped, r.team, r.pos, r.nfl].some((v) => String(v).toLowerCase().includes(q))) continue;
      const k = String(r.franchiseId);
      if (!map.has(k)) map.set(k, { name: String(r.team).trim(), rows: [] });
      map.get(k)!.rows.push(r);
    }
    return [...map.entries()];
  }, [exportRows, q]);
  const shown = groups.reduce((n, [, g]) => n + g.rows.length, 0);

  if (!known) return <UnknownLeague page="rosters" code={code} />;

  const title = `${data ? `${data.season} ` : ''}${CODE} Rosters`;
  if (!data)
    return (
      <PageShell>
        <LeagueTitle page="rosters" code={code} title={title} />
        {isLoading
          ? <LoadingTable message="Pulling every roster from MFL&hellip;" />
          : <LoadFailed what="The rosters" error={error} refreshing={refreshing} onRetry={refresh} />}
      </PageShell>
    );

  const teamName = data.teams.find((t) => t.id === team)?.name.trim();
  const csvHref = `/api/rosters/${code}?format=csv${team === ALL ? '' : `&team=${team}`}`;
  const copyRows = () => toTsv(data.columns.map((c) => c.label), exportRows.map((r) => data.columns.map((c) => r[c.key])));

  const labelOf = (key: string) => data.columns.find((c) => c.key === key)?.label ?? '';
  // KDL calls both the roster spot and the contract tag "Status".
  const moneyColumns = data.columns
    .filter((c) => MONEY_KEYS.includes(c.key))
    .map((c) => ({ ...c, label: c.label === 'Status' ? 'Contract' : c.label }));
  const draftLabel = labelOf('draftRound').replace(/ Rd$/, '');
  const pointsLabel = labelOf('points');
  const facts = [
    { label: 'Players', value: exportRows.length },
    { label: 'Season', value: data.season },
    { label: 'Pulled from MFL', value: formatFetched(data.fetchedAt) },
  ];

  return (
    <PageShell>
      <LeagueTitle page="rosters" code={code} title={title} teams={data.teams.length} facts={facts} />
      <RefreshFailed what="these are the rosters" error={error} fetchedAt={data.fetchedAt} />

      <div className="mt-6 grid grid-cols-[6.5rem_minmax(0,1fr)] items-end gap-3 lg:flex lg:gap-4">
        <div className="lg:w-28"><LeagueSelect page="rosters" code={code} /></div>
        <div className="lg:w-64">
          <SelectField id="team" label="Team" value={team} onChange={setTeam}>
            <option value={ALL}>All teams</option>
            {data.teams.map((t) => <option key={t.id} value={t.id}>{t.name.trim()}</option>)}
          </SelectField>
        </div>
        <div className="col-span-2 lg:w-60">
          <label htmlFor="player" className="mb-1 block text-[0.875rem] font-semibold text-text-secondary">Player</label>
          <div className="relative">
            <Search size={17} aria-hidden className="pointer-events-none absolute left-3 top-3.5 text-muted-foreground" />
            <Input id="player" type="search" autoComplete="off" placeholder="Name or position" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
        </div>
        <div className="col-span-2 flex gap-2 sm:gap-3 lg:ml-auto">
          <RefreshButton refreshing={refreshing} onClick={refresh} />
          <Button asChild variant="outline" className="max-[359px]:px-3"><a href={csvHref}><Download aria-hidden /> CSV</a></Button>
          <CopyForExcel getText={copyRows} what={teamName ? `${teamName} roster` : 'All rosters'} />
        </div>
      </div>
      <p className="mt-3 max-w-[70ch] text-pretty text-[0.9375rem] text-text-secondary">
        Copy for Excel and CSV give you {teamName ?? 'every team'} in one table. The player search only changes what you see here.
      </p>
      <p role="status" className="sr-only">{q ? `${shown} players shown.` : ''}</p>

      {groups.length === 0 ? (
        <div className="mt-6 border-2 border-input p-6">
          <p className="font-bold">No player matches &ldquo;{search.trim()}&rdquo;.</p>
          <p className="mt-1 text-text-secondary">{teamName ? `Only ${teamName} is being searched.` : 'Check the spelling, or they may be a free agent.'}</p>
          <Button variant="outline" className="mt-4" onClick={() => { setSearch(''); setTeam(ALL); }}>Show all players</Button>
        </div>
      ) : (
        <div className="mt-8 grid gap-10">
          {groups.map(([id, g]) => (
            <section key={id} aria-labelledby={`team-${id}`}>
              <div className="mb-3 flex items-baseline justify-between gap-4">
                <h2 id={`team-${id}`} className="heading-4 min-w-0 break-words">{g.name}</h2>
                <span className="num whitespace-nowrap text-[0.9375rem] text-text-secondary">{g.rows.length} {g.rows.length === 1 ? 'player' : 'players'}</span>
              </div>
              <div className="border-2 border-input">
                {/* Below xl: position, player and points first; the rest below. */}
                <div aria-hidden className="grid grid-cols-[2.75rem_1fr_auto] gap-x-2 bg-table-head px-3 py-2 text-[0.875rem] font-bold text-table-head-foreground xl:hidden">
                  <span>Pos</span><span>Player</span><span>{pointsLabel}</span>
                </div>
                <ul className="xl:hidden">
                  {g.rows.map((r, i) => {
                    const contract = moneyColumns.filter((c) => r[c.key] !== '').map((c) => (c.key === 'salary' ? money(c.key, r[c.key]) : `${c.label} ${r[c.key]}`));
                    const d = drafted(r);
                    const details = [...contract, ...(d ? [`${draftLabel} ${d}`] : [])].join(', ');
                    return (
                      <li key={String(r.playerId)} className={`grid grid-cols-[2.75rem_1fr_auto] gap-x-2 px-3 py-2.5 ${i ? 'border-t border-border' : ''}`}>
                        <span className="text-[0.9375rem] font-semibold leading-6 text-text-secondary">{r.pos}</span>
                        <span className="min-w-0 break-words font-bold leading-6">{r.player}</span>
                        <span className="num text-right leading-6">{points(r.points)}</span>
                        <span className="col-span-2 col-start-2 flex flex-wrap gap-x-3 text-[0.9375rem] text-text-secondary">
                          <span>{r.nfl}</span>
                          {r.status !== 'Active' && <span>{r.status === 'IR' ? 'On IR' : r.status}</span>}
                          {r.rookie && <span>Rookie</span>}
                          <Injury value={r.injury} />
                        </span>
                        {details && <span className="num col-span-2 col-start-2 text-[0.875rem] text-muted-foreground">{details}</span>}
                      </li>
                    );
                  })}
                </ul>

                <table className="hidden w-full table-fixed border-collapse xl:table">
                  <thead className="bg-table-head text-table-head-foreground">
                    <tr>
                      <th scope="col" className={`${th} text-left`}>Player</th>
                      <th scope="col" className={`${th} w-[4.5rem] text-left`}>Pos</th>
                      <th scope="col" className={`${th} w-[4.5rem] text-left`}>NFL</th>
                      <th scope="col" className={`${th} w-24 text-left`}>Roster</th>
                      <th scope="col" className={`${th} w-40 text-left`}>Injury</th>
                      {moneyColumns.map((c) => <th key={c.key} scope="col" className={`${th} ${moneyColumns.length > 2 ? 'w-24' : 'w-28'} text-right`}>{c.label}</th>)}
                      <th scope="col" className={`${th} w-28 text-right`}>{draftLabel}</th>
                      <th scope="col" className={`${th} w-28 text-right`}>{pointsLabel}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.rows.map((r, i) => (
                      <tr key={String(r.playerId)} className={`${i ? 'border-t border-border' : ''} transition-colors duration-150 hover:bg-surface-raised`}>
                        <th scope="row" className={`${tdWrap} text-left font-semibold`}>
                          {r.player}{r.rookie && <span className="ml-2 text-[0.875rem] font-normal text-muted-foreground">Rookie</span>}
                        </th>
                        <td className={`${td} text-text-secondary`}>{r.pos}</td>
                        <td className={`${td} text-text-secondary`}>{r.nfl}</td>
                        <td className={`${td} ${r.status === 'Active' ? 'text-muted-foreground' : 'font-semibold'}`}>{r.status}</td>
                        <td className={td}><Injury value={r.injury} /></td>
                        {moneyColumns.map((c) => <td key={c.key} className={`${td} num text-right`}>{money(c.key, r[c.key])}</td>)}
                        <td className={`${td} num text-right text-text-secondary`}>{drafted(r)}</td>
                        <td className={`${td} num text-right font-semibold`}>{points(r.points)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}
    </PageShell>
  );
}
