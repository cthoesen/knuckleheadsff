'use client';

import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { ToolHeader } from '../components/kff/ToolHeader';
import { ActionButton, Stat, Td, Th, formatFetched } from '../components/kff/SheetTools';

interface DoTeam {
  id: string;
  name: string;
  seed: number;
  record: string;
  regularSeasonPoints: number;
  bonus: number;
  weeks: Record<string, number | null>;
  weekLive: Record<string, boolean>;
  playoffPoints: number;
  total: number;
  topPlayers: number[];
  pick: number;
  tiebreak: string | null;
}

interface PlayoffSeed {
  id: string;
  name: string;
  seed: number;
  record: string;
  divisionWinner: boolean;
}

interface DraftOrderData {
  season: string;
  regularSeasonWeeks: number;
  weeksPlayed: number;
  doWeeks: number[];
  fieldProjected: boolean;
  seedsProjected: boolean;
  inProgress: boolean;
  playoffTeams: PlayoffSeed[];
  teams: DoTeam[];
  fetchedAt: string;
}

const pts = (n: number) => n.toFixed(2);

function statusLine(d: DraftOrderData) {
  const started = d.teams.some((t) => d.doWeeks.some((w) => t.weeks[w] != null));
  if (d.seedsProjected) {
    return `Projected from the standings after week ${d.weeksPlayed}. Seeds and bonuses lock after week ${d.regularSeasonWeeks}; scoring starts in week ${d.doWeeks[0]}.`;
  }
  if (!started) return `Seeds are set. Scoring starts in week ${d.doWeeks[0]} — the order below is each team's head start.`;
  if (d.inProgress) return `Weeks ${d.doWeeks[0]}–${d.doWeeks[d.doWeeks.length - 1]} in progress. Order updates as scores come in.`;
  return `Final. This is the first-round order for the ${Number(d.season) + 1} draft.`;
}

export default function BsbDraftOrderPage() {
  const [data, setData] = useState<DraftOrderData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    try {
      const res = await fetch('/api/bsb-draft-order', { cache: 'no-store' });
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
    load();
  }, []);

  // Refresh every two minutes while a DO week is being played.
  const live = !!data?.teams.some((t) => Object.values(t.weekLive).some(Boolean));
  useEffect(() => {
    if (!live) return;
    const id = setInterval(load, 120_000);
    return () => clearInterval(id);
  }, [live]);

  if (isLoading)
    return (
      <div className="min-h-screen league-bsb" style={{ background: 'var(--bg-base)' }}>
        <div style={{ display: 'grid', placeItems: 'center', minHeight: '60vh', fontFamily: 'var(--font-mono)', color: 'var(--league-color)' }}>
          <span className="kff-blink">LOADING DRAFT ORDER…</span>
        </div>
      </div>
    );

  if (error || !data)
    return (
      <div className="min-h-screen league-bsb" style={{ background: 'var(--bg-base)', padding: 'var(--space-8)' }}>
        <p style={{ color: 'var(--kff-red, #FF3B4E)', fontFamily: 'var(--font-mono)' }}>Error: {error}</p>
      </div>
    );

  const final = !data.seedsProjected && !data.inProgress;
  const projected = data.seedsProjected || data.fieldProjected;

  return (
    <div className="min-h-screen league-bsb" style={{ background: 'var(--bg-base)' }}>
      <ToolHeader code="BSB" kicker="BSB · DRAFT ORDER PLAYOFFS" title={`${data.season} Draft Order Playoffs`} backHref="/bsb" backLabel="BSB Hub" />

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
            <Stat label="Status" value={final ? 'Final' : projected ? 'Projected' : live ? 'Live' : 'Set'} />
            <Stat label="Scoring weeks" value={`${data.doWeeks[0]}–${data.doWeeks[data.doWeeks.length - 1]}`} />
            <Stat label="Pulled from MFL" value={formatFetched(data.fetchedAt)} />
          </div>
          <ActionButton onClick={() => { setRefreshing(true); load(); }}>
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} /> Refresh
          </ActionButton>
        </div>

        <p style={{ margin: '0 0 var(--space-5)', fontFamily: 'var(--font-body)', fontSize: 'var(--text-sm)', color: projected ? '#FFC94D' : 'var(--kff-ink-dim)' }}>
          {statusLine(data)}
        </p>

        <section style={{ border: '2px solid var(--kff-line)', borderRadius: 'var(--radius-sm)', background: 'var(--surface-card)', overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 760 }}>
              <thead>
                <tr>
                  <Th align="center">Pick</Th>
                  <Th>Team</Th>
                  <Th align="center">Seed</Th>
                  <Th align="center">Record</Th>
                  {data.doWeeks.map((w) => <Th key={w} align="right">Wk {w}</Th>)}
                  <Th align="right">DO Pts</Th>
                  <Th align="right">Bonus</Th>
                  <Th align="right">Total</Th>
                </tr>
              </thead>
              <tbody>
                {data.teams.map((t) => (
                  <tr key={t.id} style={{ borderTop: '1px solid var(--kff-line)' }}>
                    <Td align="center" mono strong>
                      <span style={{ color: t.pick === 1 ? 'var(--league-color)' : undefined }}>{t.pick}</span>
                    </Td>
                    <Td strong>
                      {t.name}
                      {t.tiebreak && (
                        <span style={{ display: 'block', fontWeight: 400, fontSize: 'var(--text-xs)', color: 'var(--kff-ink-mute)' }}>
                          ahead on {t.tiebreak}
                        </span>
                      )}
                    </Td>
                    <Td align="center" mono dim>{t.seed}</Td>
                    <Td align="center" mono dim>{t.record}</Td>
                    {data.doWeeks.map((w) => (
                      <Td key={w} align="right" mono dim={!t.weekLive[w]}>
                        {t.weeks[w] == null ? (
                          <span style={{ color: 'var(--kff-ink-mute)' }}>—</span>
                        ) : (
                          <span style={{ color: t.weekLive[w] ? '#5FE08C' : undefined }}>{pts(t.weeks[w]!)}</span>
                        )}
                      </Td>
                    ))}
                    <Td align="right" mono>{pts(t.playoffPoints)}</Td>
                    <Td align="right" mono dim>+{t.bonus}</Td>
                    <Td align="right" mono strong>{pts(t.total)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div style={{ display: 'grid', gap: 'var(--space-5)', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', marginTop: 'var(--space-6)' }}>
          <section style={{ border: '2px solid var(--kff-line)', borderRadius: 'var(--radius-sm)', background: 'var(--surface-card)', padding: 'var(--space-4) var(--space-5)' }}>
            <h2 style={{ margin: '0 0 var(--space-3)', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 'var(--text-sm)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-wide)', color: 'var(--kff-ink)' }}>
              {data.fieldProjected ? 'Projected playoff field' : 'Playoff field'}
            </h2>
            <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 6 }}>
              {data.playoffTeams.map((p) => (
                <li key={p.id} style={{ display: 'flex', gap: 10, fontFamily: 'var(--font-body)', fontSize: 'var(--text-sm)', color: 'var(--kff-ink-dim)' }}>
                  <span style={{ fontFamily: 'var(--font-mono)', width: 18, color: 'var(--kff-ink-mute)' }}>{p.seed}</span>
                  <span style={{ flex: 1, color: 'var(--kff-ink)' }}>{p.name}</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{p.record}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', width: 28, textAlign: 'right', color: 'var(--league-color)' }}>{p.divisionWinner ? 'DIV' : ''}</span>
                </li>
              ))}
            </ol>
          </section>

          <section style={{ border: '2px solid var(--kff-line)', borderRadius: 'var(--radius-sm)', background: 'var(--surface-card)', padding: 'var(--space-4) var(--space-5)' }}>
            <h2 style={{ margin: '0 0 var(--space-3)', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 'var(--text-sm)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-wide)', color: 'var(--kff-ink)' }}>
              How it works
            </h2>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6, fontFamily: 'var(--font-body)', fontSize: 'var(--text-sm)', color: 'var(--kff-ink-dim)' }}>
              <li>The 8 teams that miss the playoffs score total points in weeks {data.doWeeks[0]}–{data.doWeeks[data.doWeeks.length - 1]}. No head-to-head.</li>
              <li>Bonus by regular-season seed, added once: seed 9 +0, seed 10 +10, up to seed 16 +70. Seeds go by record, then points scored.</li>
              <li>Highest total gets the 1st pick next season, and so on.</li>
              <li>Ties: best week, then second-best, then third-best, then top single-player weekly score.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
