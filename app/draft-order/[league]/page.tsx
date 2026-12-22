'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AlertTriangle, Check, Copy, RefreshCw } from 'lucide-react';
import { ToolHeader } from '../../components/kff/ToolHeader';
import { ActionButton, Stat, Td, Th, copyText, formatFetched, toTsv } from '../../components/kff/SheetTools';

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

const LEAGUES = ['kkl', 'kdl', 'mmh', 'bsb'];
const pts = (n: number) => n.toFixed(2);

function statusLine(d: DraftOrderData) {
  const next = Number(d.season) + 1;
  if (d.phase === 'regular') {
    return `Projected from the standings after week ${d.weeksPlayed}: the playoff field and bracket follow the bylaws' seeding, with the better seed winning every game. Updates as games are played.`;
  }
  if (d.phase === 'playoffs') {
    return d.live
      ? 'Playoff games in progress — the order follows the current leaders and updates every two minutes.'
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

export default function DraftOrderPage() {
  const code = String(useParams<{ league: string }>().league ?? '').toLowerCase();
  const known = LEAGUES.includes(code);
  const CODE = code.toUpperCase();

  const [data, setData] = useState<DraftOrderData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [copied, setCopied] = useState(false);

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

  const shell = (children: React.ReactNode) => (
    <div className={`min-h-screen league-${known ? code : 'kkl'}`} style={{ background: 'var(--bg-base)' }}>{children}</div>
  );

  if (!known)
    return shell(<p style={{ padding: 'var(--space-8)', fontFamily: 'var(--font-mono)', color: 'var(--kff-ink-dim)' }}>No draft order tracker for “{code}”.</p>);

  if (isLoading)
    return shell(
      <div style={{ display: 'grid', placeItems: 'center', minHeight: '60vh', fontFamily: 'var(--font-mono)', color: 'var(--league-color)' }}>
        <span className="kff-blink">LOADING DRAFT ORDER…</span>
      </div>
    );

  if (error || !data)
    return shell(<p style={{ padding: 'var(--space-8)', color: 'var(--kff-red, #FF3B4E)', fontFamily: 'var(--font-mono)' }}>Error: {error}</p>);

  const next = Number(data.season) + 1;
  const statusLabel = data.phase === 'final' ? 'Final' : data.phase === 'regular' ? 'Projected' : data.live ? 'Live' : 'Playoffs';
  const weeks = [...new Set(data.games.map((g) => g.week))];
  const showRange = data.phase === 'playoffs';

  async function onCopy() {
    const tsv = toTsv(COPY_COLUMNS.map(([h]) => h), data!.picks.map((p) => COPY_COLUMNS.map(([, f]) => f(p))));
    if (await copyText(tsv)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  }

  return shell(
    <>
      <ToolHeader code={CODE} kicker={`${CODE} · NEXT SEASON`} title={`${next} Draft Order`} backHref={`/${code}`} backLabel={`${CODE} Hub`} />

      <div style={{ maxWidth: 'var(--container-xl)', margin: '0 auto', padding: 'var(--space-6) var(--space-4)' }}>
        <div
          style={{
            display: 'flex', flexWrap: 'wrap', gap: 'var(--space-4)', alignItems: 'center',
            justifyContent: 'space-between', marginBottom: 'var(--space-5)',
            padding: 'var(--space-4) var(--space-5)', borderRadius: 'var(--radius-sm)',
            background: 'var(--surface-inset)', border: '2px solid var(--kff-line)',
          }}
        >
          <div style={{ display: 'flex', gap: 'var(--space-6)', flexWrap: 'wrap' }}>
            <Stat label="Status" value={statusLabel} />
            <Stat label="Based on" value={`${data.season} season`} />
            <Stat label="Pulled from MFL" value={formatFetched(data.fetchedAt)} />
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
            <ActionButton onClick={onCopy}>
              {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied' : 'Copy for Excel'}
            </ActionButton>
            <ActionButton onClick={() => { setRefreshing(true); load(); }}>
              <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} /> Refresh
            </ActionButton>
          </div>
        </div>

        <p style={{ margin: '0 0 var(--space-5)', fontFamily: 'var(--font-body)', fontSize: 'var(--text-sm)', color: data.phase === 'final' ? 'var(--kff-ink-dim)' : '#FFC94D' }}>
          {statusLine(data)}
          {code === 'bsb' && data.phase === 'playoffs' && ' Picks 1–8 follow the current Draft Order Playoffs totals and stay open until week 17 is final.'}
        </p>

        {data.seedingWarnings.length > 0 && (
          <div
            role="alert"
            style={{
              display: 'flex', gap: 'var(--space-3)', marginBottom: 'var(--space-5)',
              padding: 'var(--space-3) var(--space-4)', borderRadius: 'var(--radius-sm)',
              border: '2px solid #FFC94D', background: 'color-mix(in srgb, #FFC94D 10%, transparent)',
              fontFamily: 'var(--font-body)', fontSize: 'var(--text-sm)', color: 'var(--kff-ink)',
            }}
          >
            <AlertTriangle size={18} style={{ color: '#FFC94D', flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>MFL&apos;s bracket seeding differs from the bylaws.</strong>
              <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                {data.seedingWarnings.map((w) => <li key={w}>{w}</li>)}
              </ul>
              <span style={{ color: 'var(--kff-ink-dim)' }}>Seeds below follow the bylaws; game results follow the matchups MFL actually plays.</span>
            </div>
          </div>
        )}

        <section style={{ border: '2px solid var(--kff-line)', borderRadius: 'var(--radius-sm)', background: 'var(--surface-card)', overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 760 }}>
              <thead>
                <tr>
                  <Th align="center">Pick</Th>
                  <Th>Team</Th>
                  <Th align="center">Record</Th>
                  <Th align="right">PF</Th>
                  <Th align="right">PA</Th>
                  <Th align="center">Seed</Th>
                  <Th>Status</Th>
                  {showRange && <Th align="center">Can land</Th>}
                </tr>
              </thead>
              <tbody>
                {data.picks.map((p) => (
                  <tr key={p.id} style={{ borderTop: '1px solid var(--kff-line)' }}>
                    <Td align="center" mono strong>
                      <span style={{ color: p.set ? 'var(--league-color)' : undefined }}>{p.pick}</span>
                    </Td>
                    <Td strong>
                      {p.name}
                      {p.tiebreak && (
                        <span style={{ display: 'block', fontWeight: 400, fontSize: 'var(--text-xs)', color: 'var(--kff-ink-mute)' }}>
                          picks first on {p.tiebreak}
                        </span>
                      )}
                    </Td>
                    <Td align="center" mono dim>{p.record}</Td>
                    <Td align="right" mono dim>{pts(p.pointsFor)}</Td>
                    <Td align="right" mono dim>{pts(p.pointsAgainst)}</Td>
                    <Td align="center" mono dim>{p.seed ?? '—'}</Td>
                    <Td dim>{p.status}</Td>
                    {showRange && (
                      <Td align="center" mono>
                        {p.set ? (
                          <span style={{ color: 'var(--league-color)' }}>Set</span>
                        ) : p.range ? (
                          `${p.range[0]}–${p.range[1]}`
                        ) : '—'}
                      </Td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <p style={{ margin: 'var(--space-3) 0 0', fontFamily: 'var(--font-body)', fontSize: 'var(--text-xs)', color: 'var(--kff-ink-mute)' }}>
          Shows where each team&apos;s own pick lands. Traded picks aren&apos;t reflected.
          {code === 'bsb' && (
            <>
              {' '}Week-by-week scores for picks 1–8 are on the{' '}
              <Link href="/bsb-draft-order" style={{ color: 'var(--league-color)', textDecoration: 'underline' }}>Draft Order Playoffs</Link> page.
            </>
          )}
        </p>

        <div style={{ display: 'grid', gap: 'var(--space-5)', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', marginTop: 'var(--space-6)' }}>
          <section style={{ border: '2px solid var(--kff-line)', borderRadius: 'var(--radius-sm)', background: 'var(--surface-card)', padding: 'var(--space-4) var(--space-5)' }}>
            <h2 style={{ margin: '0 0 var(--space-3)', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 'var(--text-sm)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-wide)', color: 'var(--kff-ink)' }}>
              {data.phase === 'regular' ? 'Projected bracket' : 'Playoff bracket'}
            </h2>
            <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
              {weeks.map((w) => (
                <div key={w}>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)', color: 'var(--kff-ink-mute)', marginBottom: 6 }}>
                    WEEK {w} · {data.games.find((g) => g.week === w)?.label.toUpperCase()}
                    {data.games.some((g) => g.week === w && g.label === '3rd-place game') && data.games.some((g) => g.week === w && g.label !== '3rd-place game') ? ' & 3RD PLACE' : ''}
                  </div>
                  <div style={{ display: 'grid', gap: 6 }}>
                    {data.games.filter((g) => g.week === w).map((g) => <GameRow key={g.key} g={g} />)}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section style={{ border: '2px solid var(--kff-line)', borderRadius: 'var(--radius-sm)', background: 'var(--surface-card)', padding: 'var(--space-4) var(--space-5)' }}>
            <h2 style={{ margin: '0 0 var(--space-3)', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 'var(--text-sm)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-wide)', color: 'var(--kff-ink)' }}>
              How it works
            </h2>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6, fontFamily: 'var(--font-body)', fontSize: 'var(--text-sm)', color: 'var(--kff-ink-dim)' }}>
              {data.rules.map((r) => <li key={r}>{r}</li>)}
              <li>Records are regular season only (weeks 1–{data.regularSeasonWeeks}).</li>
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}

function GameRow({ g }: { g: Game }) {
  const side = (s: Side) => {
    const won = g.winnerId != null && s.id === g.winnerId;
    return (
      <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
        <span style={{ fontFamily: 'var(--font-mono)', width: 16, textAlign: 'right', color: 'var(--kff-ink-mute)', fontSize: 'var(--text-xs)' }}>{s.seed ?? ''}</span>
        <span style={{ flex: 1, color: won ? 'var(--kff-ink)' : 'var(--kff-ink-dim)', fontWeight: won ? 700 : 400 }}>{s.name}</span>
        <span style={{ fontFamily: 'var(--font-mono)', color: g.status === 'live' ? '#5FE08C' : 'var(--kff-ink-dim)' }}>
          {s.score != null ? s.score.toFixed(2) : ''}
        </span>
      </div>
    );
  };
  const tag = g.status === 'final' ? 'FINAL' : g.status === 'live' ? 'LIVE' : 'PROJECTED';
  return (
    <div style={{ padding: '6px 10px', borderRadius: 'var(--radius-sm)', background: 'var(--surface-inset)', border: '1px solid var(--kff-line)', fontFamily: 'var(--font-body)', fontSize: 'var(--text-sm)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: 10, color: g.status === 'live' ? '#5FE08C' : 'var(--kff-ink-mute)', marginBottom: 2 }}>
        <span>{g.label === '3rd-place game' ? '3RD-PLACE GAME' : ''}</span>
        <span>{tag}</span>
      </div>
      {side(g.home)}
      {side(g.away)}
    </div>
  );
}
