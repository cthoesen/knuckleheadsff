import { NextRequest, NextResponse } from 'next/server';
import { getDraftOrder } from '@/lib/draft-order';
import type { LeagueCode } from '@/lib/mfl';

export const dynamic = 'force-dynamic';

// Update the season when ready to roll to a new one. BSB has its own tracker
// (/bsb-draft-order) because its order comes from the DO Playoffs.
const LEAGUES: Partial<Record<LeagueCode, { leagueId: string; season: string }>> = {
  kkl: { leagueId: '45267', season: '2026' },
  kdl: { leagueId: '68756', season: '2026' },
  mmh: { leagueId: '72966', season: '2026' },
};

export async function GET(req: NextRequest, { params }: { params: Promise<{ league: string }> }) {
  const code = (await params).league.toLowerCase() as LeagueCode;
  const cfg = LEAGUES[code];
  if (!cfg) return NextResponse.json({ error: `Unknown league "${code}"` }, { status: 404 });

  // ?season=2025 looks back at a finished season (its results produced the
  // following year's draft). Only past seasons, never ahead of the config.
  const asked = req.nextUrl.searchParams.get('season');
  const season = asked && /^\d{4}$/.test(asked) && Number(asked) <= Number(cfg.season) && Number(asked) >= 2020 ? asked : cfg.season;

  try {
    // ?asOf=15 replays a past season as of that week (testing the playoff views).
    const asOf = season !== cfg.season ? Number(req.nextUrl.searchParams.get('asOf')) || undefined : undefined;
    const result = await getDraftOrder(code, cfg.leagueId, season, asOf);
    return NextResponse.json({ ...result, fetchedAt: new Date().toISOString() });
  } catch (error: any) {
    console.error('Draft Order API Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
