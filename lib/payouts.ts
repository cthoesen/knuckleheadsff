/**
 * League prize money. Each league's pool is its entry fees less its share of
 * the MFL site fees, split by the percentages in its bylaws.
 *
 * New season: update `season`, `entryFee`, `teams` and SITE_FEES_TOTAL.
 */
import type { LeagueCode } from './leagues';

/** What MFL charged for all four leagues in 2026. The multi-league discount is shared evenly. */
export const SITE_FEES_TOTAL = 341.54;
const LEAGUES_SHARING = 4;

export type Place = 'champion' | 'runner-up' | 'third';

export interface PayoutRules {
  season: string;
  entryFee: number;
  teams: number;
  /** Percent of the prize pool, as in the bylaws. Must add up to 100. */
  shares: { place: Place; label: string; percent: number }[];
  bylaws: string;
}

export const PAYOUTS: Partial<Record<LeagueCode, PayoutRules>> = {
  kkl: {
    season: '2026',
    entryFee: 150,
    teams: 12,
    shares: [
      { place: 'champion', label: 'Champion', percent: 62.5 },
      { place: 'runner-up', label: 'Runner-up', percent: 25 },
      { place: 'third', label: '3rd place', percent: 12.5 },
    ],
    bylaws: 'Article V',
  },
};

/** Worked in whole cents; any leftover cent goes to first place so the prizes always add up to the pool. */
export function prizePool(r: PayoutRules) {
  const collected = Math.round(r.entryFee * r.teams * 100);
  const siteFee = Math.round((SITE_FEES_TOTAL * 100) / LEAGUES_SHARING);
  const pool = collected - siteFee;
  const cents = r.shares.map((s) => Math.round((pool * s.percent) / 100));
  cents[0] += pool - cents.reduce((a, b) => a + b, 0);
  return {
    collected: collected / 100,
    siteFee: siteFee / 100,
    pool: pool / 100,
    prizes: r.shares.map((s, i) => ({ ...s, amount: cents[i] / 100 })),
  };
}
