/**
 * League prize money. Each league's pool is its entry fees less its share of
 * the MFL site fees, split as its bylaws say: by percentage (KKL, KDL), or by
 * set dollar amounts for each round a team reaches (MMH, BSB).
 *
 * New season: update `season`, `entryFee`, `teams` and SITE_FEES_TOTAL.
 */
import type { LeagueCode } from './leagues';
import type { BracketGameView, DraftOrderResult } from './draft-order';

/** What MFL charged for all four leagues in 2026. The multi-league discount is shared evenly. */
export const SITE_FEES_TOTAL = 341.54;
const LEAGUES_SHARING = 4;

export type Place = 'champion' | 'runner-up' | 'third';
export type Round = 'division' | 'wild-card' | 'second-round' | 'super-bowl' | 'runner-up' | 'champion';

interface Base {
  season: string;
  entryFee: number;
  teams: number;
  bylaws: string;
}
export interface PercentRules extends Base {
  kind: 'percent';
  /** Percent of the prize pool, as in the bylaws. Must add up to 100. */
  shares: { place: Place; label: string; percent: number }[];
}
export interface RoundRules extends Base {
  kind: 'rounds';
  /** Dollars for each team that gets there; they add up as a team advances. */
  awards: { round: Round; label: string; teams: number; each: number }[];
}
export type PayoutRules = PercentRules | RoundRules;

export const PAYOUTS: Record<LeagueCode, PayoutRules> = {
  kkl: {
    kind: 'percent',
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
  kdl: {
    kind: 'percent',
    season: '2026',
    entryFee: 100,
    teams: 12,
    shares: [
      { place: 'champion', label: 'Champion', percent: 60 },
      { place: 'runner-up', label: 'Runner-up', percent: 25 },
      { place: 'third', label: '3rd place', percent: 15 },
    ],
    bylaws: 'Article III',
  },
  mmh: {
    kind: 'rounds',
    season: '2026',
    entryFee: 75,
    teams: 12,
    awards: [
      { round: 'division', label: 'Division winner', teams: 3, each: 44 },
      { round: 'wild-card', label: 'Wild card', teams: 4, each: 20 },
      { round: 'second-round', label: 'Reached the second round', teams: 4, each: 29 },
      { round: 'super-bowl', label: 'Reached the Super Bowl', teams: 2, each: 40 },
      { round: 'runner-up', label: 'Runner-up', teams: 1, each: 78 },
      { round: 'champion', label: 'Champion', teams: 1, each: 328 },
    ],
    bylaws: 'Article V',
  },
  bsb: {
    kind: 'rounds',
    season: '2026',
    entryFee: 100,
    teams: 16,
    awards: [
      { round: 'division', label: 'Division winner', teams: 4, each: 100 },
      { round: 'wild-card', label: 'Wild card', teams: 4, each: 50 },
      { round: 'second-round', label: 'Reached the second round', teams: 4, each: 50 },
      { round: 'super-bowl', label: 'Reached the Super Bowl', teams: 2, each: 50 },
      { round: 'runner-up', label: 'Runner-up', teams: 1, each: 200 },
      { round: 'champion', label: 'Champion', teams: 1, each: 405 },
    ],
    bylaws: 'Article IV',
  },
};

const toCents = (n: number) => Math.round(n * 100);

/** Everything is worked in whole cents. */
export function prizePool(r: PayoutRules) {
  const collected = toCents(r.entryFee * r.teams);
  const siteFee = Math.round(toCents(SITE_FEES_TOTAL) / LEAGUES_SHARING);
  return { collected: collected / 100, siteFee: siteFee / 100, pool: (collected - siteFee) / 100 };
}

/** Any leftover cent goes to the champion so the prizes always add up to the pool. */
export function percentPrizes(r: PercentRules) {
  const pool = toCents(prizePool(r).pool);
  const cents = r.shares.map((s) => Math.round((pool * s.percent) / 100));
  cents[0] += pool - cents.reduce((a, b) => a + b, 0);
  return r.shares.map((s, i) => ({ ...s, amount: cents[i] / 100 }));
}

/** The set amounts, with whatever is left in the pool added to the champion's. */
export function roundAwards(r: RoundRules) {
  const leftover = toCents(prizePool(r).pool) - r.awards.reduce((sum, a) => sum + toCents(a.each) * a.teams, 0);
  return {
    leftover: leftover / 100,
    awards: r.awards.map((a) => ({ ...a, each: a.round === 'champion' ? (toCents(a.each) + leftover) / 100 : a.each })),
  };
}

export type PrizeStatus = 'final' | 'leading' | 'trailing' | 'open' | 'projected';

/** How a team stands in a game that isn't settled. A level score counts as open: before kickoff nobody leads. */
export function gameStatus(g: BracketGameView, teamId: string | null): PrizeStatus {
  if (g.status === 'final') return 'final';
  if (g.status === 'upcoming' || g.home.score === g.away.score) return 'open';
  return g.winnerId === teamId ? 'leading' : 'trailing';
}

export interface TeamPrize {
  id: string;
  name: string;
  earned: { label: string; amount: number }[];
  /** If every game ends the way it stands now. */
  total: number;
  /** Already won, whatever happens next. */
  guaranteed: number;
  status: PrizeStatus;
}

/** What each playoff team takes home when prizes add up round by round. */
export function teamPrizes(r: RoundRules, data: Pick<DraftOrderResult, 'games' | 'phase' | 'picks'>): TeamPrize[] {
  const { awards } = roundAwards(r);
  const award = (round: Round) => awards.find((a) => a.round === round)!;
  const main = data.games.filter((g) => g.label !== '3rd-place game');
  const fieldSet = data.phase !== 'regular';
  const plays = (g: BracketGameView, id: string) => g.home.id === id || g.away.id === id;

  return data.picks
    .filter((p) => p.seed != null)
    .map((p) => {
      const mine = main.filter((g) => plays(g, p.id)).sort((a, b) => a.week - b.week);
      // Division winners hold the top seeds. A place in a round is certain once the game before it is final.
      const items = [{ ...award(p.seed! <= award('division').teams ? 'division' : 'wild-card'), sure: fieldSet }];
      const reached = (label: string, round: Round) => {
        const i = mine.findIndex((g) => g.label === label);
        if (i < 0) return false;
        const sure = fieldSet && mine.slice(0, i).every((g) => g.status === 'final');
        items.push({ ...award(round), sure });
        return sure;
      };
      reached('Semifinals', 'second-round');
      const inFinal = reached('Championship', 'super-bowl');
      const final = mine.find((g) => g.label === 'Championship');
      if (final) items.push({ ...award(final.winnerId === p.id ? 'champion' : 'runner-up'), sure: fieldSet && final.status === 'final' });

      const sum = (list: typeof items) => list.reduce((a, x) => a + toCents(x.each), 0);
      const settled = sum(items.filter((x) => x.sure));
      const open = mine.find((g) => g.status !== 'final');
      return {
        id: p.id,
        name: p.name,
        earned: items.map((x) => ({ label: x.label, amount: x.each })),
        total: sum(items) / 100,
        // Both finalists are sure of at least the runner-up prize.
        guaranteed: (settled + (inFinal && open ? toCents(award('runner-up').each) : 0)) / 100,
        status: !fieldSet ? ('projected' as const) : open ? gameStatus(open, p.id) : ('final' as const),
      };
    })
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}
