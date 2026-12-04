/**
 * BSB Draft Order (DO) Playoffs — bylaws Article XI, as the commissioners run it.
 *
 * The eight teams that miss the playoffs play a total-points contest over the
 * playoff weeks (15–17). Each gets a bonus by regular-season seed — seed 9 +0
 * up to seed 16 +70 — added once to the total, and the highest total earns the
 * first pick the following season.
 *
 * Article XI says "weeks 14 – 17", but week 14 is the last regular-season week
 * (Article X) and the commissioners' tracker counts weeks 15–17 only; that
 * reading is what produced the actual 2026 draft order, so it is what this does.
 *
 * Seeding (Article X): the four division winners, then the next four teams as
 * wild cards. Once week 15 has playoff matchups, MFL's actual bracket decides
 * who is out; before that the field is projected from the standings.
 */
import { mflExport } from './mfl';

const LEAGUE_ID = '62908';
export const DO_WEEKS = [15, 16, 17];
const BONUS_STEP = 10; // seed 9 = 0, seed 10 = 10, … seed 16 = 70

const toArray = <T,>(v: T | T[] | undefined | null): T[] => (v == null ? [] : Array.isArray(v) ? v : [v]);
const num = (v: unknown): number | null => {
  if (v == null || v === '') return null;
  const n = parseFloat(String(v));
  return Number.isFinite(n) ? n : null;
};

interface TeamRecord {
  id: string;
  name: string;
  division: string;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  divWins: number;
  divLosses: number;
  divTies: number;
}

const pct = (w: number, l: number, t: number) => (w + l + t ? (w + t / 2) / (w + l + t) : 0);
const winPct = (r: TeamRecord) => pct(r.wins, r.losses, r.ties);
const divPct = (r: TeamRecord) => pct(r.divWins, r.divLosses, r.divTies);

// Record first; equal percentages go to more wins ("one win is better than two
// ties"), then points for (Article X.5a / X.6a), then fewer points against.
function byRecord(a: TeamRecord, b: TeamRecord) {
  return winPct(b) - winPct(a) || b.wins - a.wins || b.pointsFor - a.pointsFor || a.pointsAgainst - b.pointsAgainst;
}
// Within a division (Article X.4): record, division record, points for, fewer points against.
function byDivisionRace(a: TeamRecord, b: TeamRecord) {
  return winPct(b) - winPct(a) || b.wins - a.wins || divPct(b) - divPct(a) || b.pointsFor - a.pointsFor || a.pointsAgainst - b.pointsAgainst;
}

export interface DoTeam {
  id: string;
  name: string;
  seed: number;
  record: string;
  regularSeasonPoints: number;
  bonus: number;
  weeks: Record<number, number | null>;
  weekLive: Record<number, boolean>;
  playoffPoints: number;
  total: number;
  /** Highest single-player starter scores across the DO weeks, best first. */
  topPlayers: number[];
  pick: number;
  /** Set when this team's place was decided by a tiebreaker, e.g. "best week". */
  tiebreak: string | null;
}

export interface PlayoffSeed {
  id: string;
  name: string;
  seed: number;
  record: string;
  divisionWinner: boolean;
}

export interface DraftOrderResult {
  season: string;
  regularSeasonWeeks: number;
  weeksPlayed: number;
  doWeeks: number[];
  /** True until week 15 has playoff matchups in MFL. */
  fieldProjected: boolean;
  /** True until the regular season is complete. */
  seedsProjected: boolean;
  /** True until every DO week has final scores. */
  inProgress: boolean;
  playoffTeams: PlayoffSeed[];
  teams: DoTeam[];
}

const recordString = (r: TeamRecord) => `${r.wins}-${r.losses}${r.ties ? `-${r.ties}` : ''}`;

export async function getDraftOrder(season: string): Promise<DraftOrderResult> {
  const opts = { leagueId: LEAGUE_ID, code: 'bsb' as const, revalidate: 0 };
  const [leagueJson, weeklyJson, ...liveJson] = await Promise.all([
    mflExport(season, 'league', opts),
    mflExport(season, 'weeklyResults', { ...opts, params: { W: 'YTD' } }),
    ...DO_WEEKS.map((w) => mflExport(season, 'liveScoring', { ...opts, params: { W: String(w) } }).catch(() => null)),
  ]);

  const league = leagueJson?.league ?? {};
  const lastRegular = parseInt(league.lastRegularSeasonWeek, 10) || 14;
  const records = new Map<string, TeamRecord>();
  for (const f of toArray<any>(league.franchises?.franchise)) {
    records.set(f.id, {
      id: f.id, name: String(f.name ?? f.id).trim(), division: String(f.division ?? ''),
      wins: 0, losses: 0, ties: 0, pointsFor: 0, pointsAgainst: 0, divWins: 0, divLosses: 0, divTies: 0,
    });
  }

  // Regular season, from weekly results. Unplayed weeks come back as ties with
  // no score, so a game counts only when both sides have one.
  const weeks = toArray<any>(weeklyJson?.allWeeklyResults?.weeklyResults ?? weeklyJson?.weeklyResults);
  let weeksPlayed = 0;
  let week15Bracket: Set<string> | null = null;
  for (const wk of weeks) {
    const w = parseInt(wk.week, 10);
    const matchups = toArray<any>(wk.matchup);
    if (w === DO_WEEKS[0] && matchups.length) {
      week15Bracket = new Set(matchups.flatMap((m) => toArray<any>(m.franchise).map((f) => f.id)));
    }
    if (w > lastRegular) continue;
    let played = false;
    for (const m of matchups) {
      const [a, b] = toArray<any>(m.franchise);
      const sa = num(a?.score), sb = num(b?.score);
      const ra = records.get(a?.id), rb = records.get(b?.id);
      if (sa == null || sb == null || !ra || !rb) continue;
      played = true;
      const sameDiv = ra.division && ra.division === rb.division;
      ra.pointsFor += sa; ra.pointsAgainst += sb;
      rb.pointsFor += sb; rb.pointsAgainst += sa;
      if (sa > sb) { ra.wins++; rb.losses++; if (sameDiv) { ra.divWins++; rb.divLosses++; } }
      else if (sb > sa) { rb.wins++; ra.losses++; if (sameDiv) { rb.divWins++; ra.divLosses++; } }
      else { ra.ties++; rb.ties++; if (sameDiv) { ra.divTies++; rb.divTies++; } }
    }
    if (played) weeksPlayed = Math.max(weeksPlayed, w);
  }

  // Playoff field (Article X.3): division winners, then the best four others.
  const all = [...records.values()];
  const divisions = [...new Set(all.map((r) => r.division))];
  const winners = divisions.map((d) => all.filter((r) => r.division === d).sort(byDivisionRace)[0]).filter(Boolean).sort(byRecord);
  const wildCards = all.filter((r) => !winners.includes(r)).sort(byRecord).slice(0, 8 - winners.length);
  const projectedField = [...winners, ...wildCards];

  // MFL's bracket wins once it exists — it is what actually happened.
  const fieldProjected = !week15Bracket;
  const inField = (r: TeamRecord) => (week15Bracket ? week15Bracket.has(r.id) : projectedField.includes(r));
  const playoffTeams: PlayoffSeed[] = (week15Bracket
    ? [...winners.filter(inField), ...all.filter((r) => inField(r) && !winners.includes(r)).sort(byRecord)]
    : projectedField
  ).map((r, i) => ({ id: r.id, name: r.name, seed: i + 1, record: recordString(r), divisionWinner: winners.includes(r) }));

  // Seeds 9–16: the rest, by record then points (the commissioners' tracker).
  const outside = all.filter((r) => !inField(r)).sort(byRecord);

  // DO-week scores from live scoring, which carries every team in playoff
  // weeks and holds final scores once a week is complete.
  const weekScores = new Map<string, Record<number, number | null>>();
  const weekLive = new Map<string, Record<number, boolean>>();
  const playerScores = new Map<string, number[]>();
  let completeWeeks = 0;
  DO_WEEKS.forEach((w, i) => {
    const ls = liveJson[i]?.liveScoring;
    const entries = [...toArray<any>(ls?.matchup).flatMap((m) => toArray<any>(m.franchise)), ...toArray<any>(ls?.franchise)];
    const started = entries.some((f) => (num(f.score) ?? 0) > 0);
    const remaining = entries.reduce((s, f) => s + (num(f.gameSecondsRemaining) ?? 0), 0);
    if (started && remaining === 0) completeWeeks++;
    for (const f of entries) {
      const s = weekScores.get(f.id) ?? {};
      s[w] = started ? num(f.score) : null;
      weekScores.set(f.id, s);
      const lv = weekLive.get(f.id) ?? {};
      lv[w] = started && (num(f.gameSecondsRemaining) ?? 0) > 0;
      weekLive.set(f.id, lv);
      if (started) {
        const ps = playerScores.get(f.id) ?? [];
        for (const p of toArray<any>(f.players?.player ?? f.player)) {
          if (p.status === 'starter') ps.push(num(p.score) ?? 0);
        }
        playerScores.set(f.id, ps);
      }
    }
  });

  const teams: DoTeam[] = outside.map((r, i) => {
    const seed = 9 + i;
    const bonus = i * BONUS_STEP;
    const ws = Object.fromEntries(DO_WEEKS.map((w) => [w, weekScores.get(r.id)?.[w] ?? null])) as Record<number, number | null>;
    const playoffPoints = DO_WEEKS.reduce((s, w) => s + (ws[w] ?? 0), 0);
    return {
      id: r.id, name: r.name, seed, record: recordString(r),
      regularSeasonPoints: Math.round(r.pointsFor * 100) / 100,
      bonus, weeks: ws,
      weekLive: Object.fromEntries(DO_WEEKS.map((w) => [w, weekLive.get(r.id)?.[w] ?? false])) as Record<number, boolean>,
      playoffPoints: Math.round(playoffPoints * 100) / 100,
      total: Math.round((playoffPoints + bonus) * 100) / 100,
      topPlayers: (playerScores.get(r.id) ?? []).sort((a, b) => b - a).slice(0, 5),
      pick: 0, tiebreak: null,
    };
  });

  // Article XI.5: total, then best / second / third week, then top player
  // weekly score (and the next highest after that).
  const sortedWeeks = (t: DoTeam) => DO_WEEKS.map((w) => t.weeks[w] ?? 0).sort((a, b) => b - a);
  const LABELS = ['best week', 'second-best week', 'third-best week'];
  const compare = (a: DoTeam, b: DoTeam): [number, string | null] => {
    if (b.total !== a.total) return [b.total - a.total, null];
    const wa = sortedWeeks(a), wb = sortedWeeks(b);
    for (let i = 0; i < wa.length; i++) if (wb[i] !== wa[i]) return [wb[i] - wa[i], LABELS[i] ?? 'weekly score'];
    for (let i = 0; i < Math.max(a.topPlayers.length, b.topPlayers.length); i++) {
      const pa = a.topPlayers[i] ?? 0, pb = b.topPlayers[i] ?? 0;
      if (pb !== pa) return [pb - pa, 'top player score'];
    }
    return [0, null];
  };
  teams.sort((a, b) => compare(a, b)[0]);
  teams.forEach((t, i) => {
    t.pick = i + 1;
    const next = teams[i + 1];
    if (next && t.total === next.total) {
      const [, why] = compare(t, next);
      t.tiebreak = why;
    }
  });

  return {
    season,
    regularSeasonWeeks: lastRegular,
    weeksPlayed,
    doWeeks: DO_WEEKS,
    fieldProjected,
    seedsProjected: weeksPlayed < lastRegular,
    inProgress: completeWeeks < DO_WEEKS.length,
    playoffTeams,
    teams,
  };
}
