/**
 * Next season's draft order for all four leagues, live through the playoffs.
 *
 * Bylaws, as checked against the actual 2026 drafts (all three matched once
 * traded picks were accounted for):
 *
 *   KKL / KDL — picks 1–9 go to every team except the top three, worst
 *   regular-season record first (playoff teams included); 3rd-place game
 *   winner picks 10, runner-up 11, champion 12.
 *
 *   MMH — picks 1–5 to non-playoff teams by worst record, 6–8 to first-round
 *   losers, 9–10 to second-round losers, runner-up 11, champion 12. Within a
 *   round we order by record too, using the tiebreakers below for ties (the
 *   bylaws can also be read as fewest points first; both gave the same 2026
 *   order).
 *
 *   BSB — picks 1–8 come from the Draft Order Playoffs (bsb-draft-order.ts),
 *   9–12 to first-round losers, 13–14 to second-round losers, runner-up 15,
 *   champion 16. Within a round it is worst record first, then the
 *   tiebreakers below, as in the commissioners' 2025 tracker workbook.
 *   Article XIV.5b (picks 2–5 by worst winning percentage) contradicts
 *   Article XI.4 and was not used for the 2026 draft; XI.4 is followed here.
 *
 *   Ties on winning percentage: fewer points for, then more points against,
 *   then worse division record, then a coin flip.
 *
 * Seeding follows the bylaws, not MFL's bracket — MFL seeds from league
 * settings and has disagreed (MMH 2026). Game results always come from the
 * matchups MFL actually played, and any seeding mismatch is reported.
 *
 * Before the bracket is set the field and bracket are projected from the
 * standings with the better seed winning every game. Once the playoffs start,
 * every remaining game outcome is tried, so each pick is either set or shown
 * with the range it can still land in.
 */
import { mflExport, LeagueCode } from './mfl';
import { getDraftOrder as getDoPlayoffs, DoTeam } from './bsb-draft-order';

type Format = 'top3' | 'rounds';

interface Rules {
  format: Format;
  fieldSize: number;
  /** Same-division ties use division record before points (KDL, MMH). */
  divisionPctFirst: boolean;
  /** Non-playoff teams are ordered by the Draft Order Playoffs (BSB). */
  doPlayoffs?: boolean;
  draftName: string;
  rules: string[];
}

const TIES = 'Ties on winning percentage: fewer points for picks first, then more points against, then worse division record, then a coin flip.';

export const DRAFT_ORDER_RULES: Partial<Record<LeagueCode, Rules>> = {
  kkl: {
    format: 'top3',
    fieldSize: 8,
    divisionPctFirst: false,
    draftName: 'free agent draft',
    rules: [
      'Picks 1–9: every team except the top three, worst regular-season record first — playoff teams included.',
      'Pick 10: 3rd-place game winner. Pick 11: runner-up. Pick 12: champion.',
      TIES,
      'Snake draft: even-numbered rounds run in reverse.',
    ],
  },
  kdl: {
    format: 'top3',
    fieldSize: 6,
    divisionPctFirst: true,
    draftName: 'rookie draft',
    rules: [
      'Picks 1–9: every team except the top three, worst regular-season record first — playoff teams included.',
      'Pick 10: 3rd-place game winner. Pick 11: runner-up. Pick 12: KDL Super Bowl champion.',
      TIES,
      'Rookie draft: 5 rounds, same order every round.',
    ],
  },
  mmh: {
    format: 'rounds',
    fieldSize: 7,
    divisionPctFirst: true,
    draftName: 'rookie draft',
    rules: [
      'Picks 1–5: teams that missed the playoffs, worst regular-season record first.',
      'Picks 6–8: first-round losers. Picks 9–10: second-round losers. Worst record first within each round.',
      'Pick 11: runner-up. Pick 12: MMH Super Bowl champion.',
      TIES,
      'Rookie draft: 5 rounds, same order every round.',
    ],
  },
  bsb: {
    format: 'rounds',
    fieldSize: 8,
    divisionPctFirst: true,
    doPlayoffs: true,
    draftName: 'free agent draft',
    rules: [
      'Picks 1–8: the Draft Order Playoffs. Highest total over weeks 15–17, plus the seed bonus, picks first.',
      'Picks 9–12: first-round losers. Picks 13–14: second-round losers. Worst record first within each round.',
      'Pick 15: runner-up. Pick 16: BSB champion.',
      TIES,
      'Serpentine draft: even-numbered rounds run in reverse.',
    ],
  },
};

const toArray = <T,>(v: T | T[] | undefined | null): T[] => (v == null ? [] : Array.isArray(v) ? v : [v]);
const num = (v: unknown): number | null => {
  if (v == null || v === '') return null;
  const n = parseFloat(String(v));
  return Number.isFinite(n) ? n : null;
};
const cents = (n: number) => Math.round(n * 100) / 100;

interface Rec {
  id: string;
  name: string;
  division: string;
  w: number; l: number; t: number;
  pf: number; pa: number;
  dw: number; dl: number; dt: number;
}

const pctOf = (w: number, l: number, t: number) => (w + l + t ? (w + t / 2) / (w + l + t) : 0);
const winPct = (r: Rec) => pctOf(r.w, r.l, r.t);
const divPct = (r: Rec) => pctOf(r.dw, r.dl, r.dt);
const recordStr = (w: number, l: number, t: number) => `${w}-${l}${t ? `-${t}` : ''}`;

/** Draft order: negative when `a` picks before `b` (worse team first), with the deciding tiebreaker. */
function draftCompare(a: Rec, b: Rec): [number, string | null] {
  const p = winPct(a) - winPct(b);
  if (p) return [p, null];
  if (a.pf !== b.pf) return [a.pf - b.pf, 'fewer points for'];
  if (a.pa !== b.pa) return [b.pa - a.pa, 'more points against'];
  const d = divPct(a) - divPct(b);
  if (d) return [d, 'worse division record'];
  return [0, 'coin flip needed'];
}
const draftSort = (a: Rec, b: Rec) => draftCompare(a, b)[0] || a.id.localeCompare(b.id);

// --- MFL bracket --------------------------------------------------------------

interface Slot {
  fid?: string;
  seed?: number;
  winnerOf?: string; // game key "bracket:game"
  loserOf?: string;
  points: number | null;
}
interface Game {
  key: string;
  bracket: string;
  week: number;
  label: string;
  isFinal: boolean; // championship game of the main bracket
  isThird: boolean;
  home: Slot;
  away: Slot;
}

function parseSlot(s: any, bracket: string): Slot {
  const ref = (id: unknown) => (id == null ? undefined : `${s.bracket ?? bracket}:${id}`);
  return {
    fid: s?.franchise_id || undefined,
    seed: s?.seed ? parseInt(s.seed, 10) : undefined,
    winnerOf: ref(s?.winner_of_game),
    loserOf: ref(s?.loser_of_game),
    points: num(s?.points),
  };
}

export type GameStatus = 'final' | 'live' | 'upcoming';

export interface DraftPick {
  pick: number;
  id: string;
  name: string;
  record: string;
  pct: number;
  pointsFor: number;
  pointsAgainst: number;
  divisionRecord: string;
  seed: number | null;
  /** e.g. "Missed playoffs", "Lost in week 15", "Champion", "Alive". */
  status: string;
  /** Pick can no longer change. */
  set: boolean;
  /** Earliest / latest pick still possible (playoffs only). */
  range: [number, number] | null;
  /** Why this team picks ahead of the next one when records tie. */
  tiebreak: string | null;
}

export interface BracketGameView {
  key: string;
  week: number;
  label: string;
  status: GameStatus;
  projected: boolean;
  home: { id: string | null; name: string; seed: number | null; score: number | null };
  away: { id: string | null; name: string; seed: number | null; score: number | null };
  winnerId: string | null;
}

export interface DraftOrderResult {
  league: LeagueCode;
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
  picks: DraftPick[];
  games: BracketGameView[];
}

/**
 * `asOfWeek` replays a finished season as it stood after that week — playoff
 * results later than it are treated as not yet played. For checking the
 * mid-playoff views against a past season; omit for the live view.
 */
export async function getDraftOrder(code: LeagueCode, leagueId: string, season: string, asOfWeek?: number): Promise<DraftOrderResult> {
  const rules = DRAFT_ORDER_RULES[code];
  if (!rules) throw new Error(`No draft order rules for ${code}`);
  const opts = { leagueId, code, revalidate: 0 };

  const [leagueJson, weeklyJson, bracketsJson, doPlayoffs] = await Promise.all([
    mflExport(season, 'league', opts),
    mflExport(season, 'weeklyResults', { ...opts, params: { W: 'YTD' } }),
    mflExport(season, 'playoffBrackets', opts),
    rules.doPlayoffs ? getDoPlayoffs(season) : null,
  ]);
  const doTeams = new Map<string, DoTeam>((doPlayoffs?.teams ?? []).map((t) => [t.id, t]));
  const doOpen = !!doPlayoffs?.inProgress;

  const league = leagueJson?.league ?? {};
  const lastRegular = parseInt(league.lastRegularSeasonWeek, 10) || 14;

  // --- Regular-season records (weeks ≤ last regular week) ---
  const recs = new Map<string, Rec>();
  for (const f of toArray<any>(league.franchises?.franchise)) {
    recs.set(f.id, {
      id: f.id, name: String(f.name ?? f.id).trim(), division: String(f.division ?? ''),
      w: 0, l: 0, t: 0, pf: 0, pa: 0, dw: 0, dl: 0, dt: 0,
    });
  }
  let weeksPlayed = 0;
  for (const wk of toArray<any>(weeklyJson?.allWeeklyResults?.weeklyResults ?? weeklyJson?.weeklyResults)) {
    const w = parseInt(wk.week, 10);
    if (w > lastRegular || (asOfWeek != null && w > asOfWeek)) continue;
    let played = false;
    for (const m of toArray<any>(wk.matchup)) {
      const [a, b] = toArray<any>(m.franchise);
      const sa = num(a?.score), sb = num(b?.score);
      const ra = recs.get(a?.id), rb = recs.get(b?.id);
      if (sa == null || sb == null || !ra || !rb) continue;
      played = true;
      const same = ra.division !== '' && ra.division === rb.division;
      ra.pf += sa; ra.pa += sb; rb.pf += sb; rb.pa += sa;
      if (sa > sb) { ra.w++; rb.l++; if (same) { ra.dw++; rb.dl++; } }
      else if (sb > sa) { rb.w++; ra.l++; if (same) { rb.dw++; ra.dl++; } }
      else { ra.t++; rb.t++; if (same) { ra.dt++; rb.dt++; } }
    }
    if (played) weeksPlayed = Math.max(weeksPlayed, w);
  }
  for (const r of recs.values()) { r.pf = cents(r.pf); r.pa = cents(r.pa); }
  const all = [...recs.values()];

  // --- Seeds by the bylaws ---
  // BSB counts one win as better than two ties (Article X.5d).
  const wins = (a: Rec, b: Rec) => (code === 'bsb' ? b.w - a.w : 0);
  const bySeed = (a: Rec, b: Rec) => winPct(b) - winPct(a) || wins(a, b) || b.pf - a.pf || a.pa - b.pa;
  const byDivisionRace = (a: Rec, b: Rec) =>
    winPct(b) - winPct(a) || wins(a, b) || (rules.divisionPctFirst ? divPct(b) - divPct(a) : 0) || b.pf - a.pf || a.pa - b.pa;
  const divisions = [...new Set(all.map((r) => r.division))];
  const winners = divisions.map((d) => all.filter((r) => r.division === d).sort(byDivisionRace)[0]).filter(Boolean).sort(bySeed);
  const wildCards = all.filter((r) => !winners.includes(r)).sort(bySeed).slice(0, rules.fieldSize - winners.length);
  const bylawSeeds = [...winners, ...wildCards].map((r) => r.id);
  const seedOf = new Map(bylawSeeds.map((id, i) => [id, i + 1]));

  // --- Brackets ---
  const bracketList = toArray<any>(bracketsJson?.playoffBrackets?.playoffBracket);
  const isThirdBracket = (b: any) => /3rd|third/i.test(`${b.name} ${b.bracketWinnerTitle}`);
  const mainMeta = bracketList.filter((b) => !isThirdBracket(b)).sort((a, b) => Number(b.teamsInvolved) - Number(a.teamsInvolved))[0];
  if (!mainMeta) throw new Error('No playoff bracket set up in MFL');
  const thirdMeta = bracketList.find(isThirdBracket);
  const details = await Promise.all(
    [mainMeta, thirdMeta].filter(Boolean).map((b) =>
      mflExport(season, 'playoffBracket', { ...opts, params: { BRACKET_ID: String(b.id) } }).then((j) => ({ meta: b, j }))
    )
  );

  const games: Game[] = [];
  for (const { meta, j } of details) {
    const bid = String(meta.id);
    const rounds = toArray<any>(j?.playoffBracket?.playoffRound).sort((a, b) => Number(a.week) - Number(b.week));
    const weeks = rounds.map((r) => Number(r.week));
    for (const r of rounds) {
      const week = Number(r.week);
      const fromEnd = weeks.length - 1 - weeks.indexOf(week);
      const third = meta === thirdMeta;
      const label = third ? '3rd-place game' : fromEnd === 0 ? 'Championship' : fromEnd === 1 ? 'Semifinals' : Number(mainMeta.teamsInvolved) >= 8 ? 'Quarterfinals' : 'First round';
      for (const g of toArray<any>(r.playoffGame)) {
        games.push({
          key: `${bid}:${g.game_id}`, bracket: bid, week, label,
          isFinal: !third && fromEnd === 0, isThird: third,
          home: parseSlot(g.home, bid), away: parseSlot(g.away, bid),
        });
      }
    }
  }
  games.sort((a, b) => a.week - b.week || a.key.localeCompare(b.key));
  const gameByKey = new Map(games.map((g) => [g.key, g]));
  const playoffWeeks = [...new Set(games.map((g) => g.week))];

  // MFL fills franchise ids into the first round once the regular season ends.
  const populated =
    games.some((g) => !g.isThird && (g.home.fid || g.away.fid)) && (asOfWeek == null || asOfWeek > lastRegular);

  // Seeding check: MFL's seeds vs the bylaws'.
  const seedingWarnings: string[] = [];
  if (populated) {
    const mflSeed = new Map<number, string>();
    for (const g of games) for (const s of [g.home, g.away]) if (s.fid && s.seed) mflSeed.set(s.seed, s.fid);
    const nameOf = (id?: string) => (id ? recs.get(id)?.name ?? id : '—');
    for (let s = 1; s <= bylawSeeds.length; s++) {
      const m = mflSeed.get(s);
      if (m && m !== bylawSeeds[s - 1]) {
        seedingWarnings.push(`MFL has ${nameOf(m)} as seed ${s}; by the bylaws seed ${s} is ${nameOf(bylawSeeds[s - 1])}.`);
      }
    }
  }

  // --- Live / final scores for playoff weeks ---
  const liveJson = populated
    ? await Promise.all(playoffWeeks.map((w) => mflExport(season, 'liveScoring', { ...opts, params: { W: String(w) } }).catch(() => null)))
    : [];
  const liveByWeek = new Map<number, Map<string, { score: number; remaining: number }>>();
  playoffWeeks.forEach((w, i) => {
    const ls = liveJson[i]?.liveScoring;
    if (!ls || (asOfWeek != null && w > asOfWeek)) return;
    const entries = [...toArray<any>(ls.matchup).flatMap((m) => toArray<any>(m.franchise)), ...toArray<any>(ls.franchise)];
    if (!entries.some((f) => (num(f.score) ?? 0) > 0)) return; // week not started
    liveByWeek.set(w, new Map(entries.map((f) => [f.id, { score: num(f.score) ?? 0, remaining: num(f.gameSecondsRemaining) ?? 0 }])));
  });

  // --- Scenario evaluation ---
  type Choice = Map<string, 'home' | 'away'>;
  const sideTeam = (slot: Slot, choice: Choice, depth = 0): string | undefined => {
    if (depth > 10) return undefined;
    const ref = slot.winnerOf ?? slot.loserOf;
    if (ref) {
      const g = gameByKey.get(ref);
      const pick = choice.get(ref);
      if (!g || !pick) return undefined;
      const winnerSlot = pick === 'home' ? g.home : g.away;
      const loserSlot = pick === 'home' ? g.away : g.home;
      return sideTeam(slot.winnerOf ? winnerSlot : loserSlot, choice, depth + 1);
    }
    if (populated) return slot.fid;
    return slot.seed ? bylawSeeds[slot.seed - 1] : undefined;
  };

  const stateOf = (g: Game, home?: string, away?: string): { status: GameStatus; sh: number | null; sa: number | null } => {
    if (!populated || !home || !away) return { status: 'upcoming', sh: null, sa: null };
    const lw = liveByWeek.get(g.week);
    const lh = lw?.get(home), la = lw?.get(away);
    if (lh && la) return { status: lh.remaining + la.remaining > 0 ? 'live' : 'final', sh: lh.score, sa: la.score };
    const replayed = asOfWeek == null || g.week <= asOfWeek;
    if (replayed && g.home.fid === home && g.away.fid === away && g.home.points != null && g.away.points != null) {
      return { status: 'final', sh: g.home.points, sa: g.away.points };
    }
    return { status: 'upcoming', sh: null, sa: null };
  };

  // Projected path: finals as played, live games to the leader, the rest to the better seed.
  const projected: Choice = new Map();
  const finalChoice: Choice = new Map();
  const views: BracketGameView[] = [];
  const nameOf = (id?: string) => (id ? recs.get(id)?.name ?? id : 'TBD');
  for (const g of games) {
    const h = sideTeam(g.home, projected), a = sideTeam(g.away, projected);
    const st = stateOf(g, h, a);
    let pick: 'home' | 'away';
    if (st.status !== 'upcoming' && st.sh != null && st.sa != null) pick = st.sa > st.sh ? 'away' : 'home';
    else pick = (seedOf.get(a ?? '') ?? 99) < (seedOf.get(h ?? '') ?? 99) ? 'away' : 'home';
    projected.set(g.key, pick);
    if (st.status === 'final') finalChoice.set(g.key, pick);
    views.push({
      key: g.key, week: g.week, label: g.label, status: st.status, projected: st.status !== 'final',
      home: { id: h ?? null, name: nameOf(h), seed: h ? seedOf.get(h) ?? null : null, score: st.sh },
      away: { id: a ?? null, name: nameOf(a), seed: a ? seedOf.get(a) ?? null : null, score: st.sa },
      winnerId: (pick === 'home' ? h : a) ?? null,
    });
  }

  interface Placement { id: string; status: string }
  const evaluate = (choice: Choice): { order: Placement[]; status: Map<string, string> } => {
    const placed = new Map<string, string>(); // id -> status
    let champ: string | undefined, ru: string | undefined, third: string | undefined;
    const lostWeek = new Map<string, number>();
    const thirdLoser = new Set<string>();
    const thirdPending = new Set<string>();
    for (const g of games) {
      const h = sideTeam(g.home, choice), a = sideTeam(g.away, choice);
      const pick = choice.get(g.key);
      if (g.isThird && h && a && !pick) { thirdPending.add(h); thirdPending.add(a); }
      if (!h || !a || !pick) continue;
      const winner = pick === 'home' ? h : a, loser = pick === 'home' ? a : h;
      if (g.isFinal) { champ = winner; ru = loser; }
      else if (g.isThird) { third = winner; thirdLoser.add(loser); }
      else lostWeek.set(loser, g.week);
    }
    const field = new Set<string>();
    for (const g of games) for (const s of [g.home, g.away]) {
      if (s.winnerOf || s.loserOf) continue;
      const id = populated ? s.fid : s.seed ? bylawSeeds[s.seed - 1] : undefined;
      if (id) field.add(id);
    }
    const statusFor = (id: string) => {
      if (id === champ) return 'Champion';
      if (id === ru) return 'Runner-up';
      if (id === third) return '3rd place';
      if (thirdLoser.has(id)) return 'Lost 3rd-place game';
      if (thirdPending.has(id)) return 'In 3rd-place game';
      if (lostWeek.has(id)) return `Lost in week ${lostWeek.get(id)}`;
      return field.has(id) ? 'In playoffs' : 'Missed playoffs';
    };
    for (const r of all) placed.set(r.id, statusFor(r.id));

    const sorted = (ids: string[], cmp: (a: Rec, b: Rec) => number = draftSort) => ids.map((id) => recs.get(id)!).sort(cmp).map((r) => r.id);
    const byDoPick = (a: Rec, b: Rec) =>
      (doTeams.get(a.id)?.pick ?? 99) - (doTeams.get(b.id)?.pick ?? 99) || draftSort(a, b);
    let order: string[];
    if (rules.format === 'top3') {
      const top = [third, ru, champ].filter(Boolean) as string[];
      order = [...sorted(all.map((r) => r.id).filter((id) => !top.includes(id))), ...top];
    } else {
      const nonField = all.map((r) => r.id).filter((id) => !field.has(id));
      const weeks = [...new Set(lostWeek.values())].sort((x, y) => x - y);
      order = [
        ...sorted(nonField, rules.doPlayoffs ? byDoPick : draftSort),
        ...weeks.flatMap((w) => sorted([...lostWeek].filter(([, lw]) => lw === w).map(([id]) => id))),
        ...([ru, champ].filter(Boolean) as string[]),
      ];
    }
    return { order: order.map((id) => ({ id, status: placed.get(id)! })), status: placed };
  };

  const projectedOrder = evaluate(projected).order;

  // Every remaining outcome (≤ 2^8 for these brackets) → pick ranges.
  const ranges = new Map<string, [number, number]>();
  if (populated) {
    const open = games.filter((g) => !finalChoice.has(g.key));
    const n = Math.min(open.length, 12);
    for (let mask = 0; mask < 1 << n; mask++) {
      const choice: Choice = new Map(finalChoice);
      open.slice(0, n).forEach((g, i) => choice.set(g.key, mask & (1 << i) ? 'away' : 'home'));
      evaluate(choice).order.forEach((p, i) => {
        const r = ranges.get(p.id);
        ranges.set(p.id, r ? [Math.min(r[0], i + 1), Math.max(r[1], i + 1)] : [i + 1, i + 1]);
      });
    }
    // Total points can't be enumerated: until the last DO week is final, all
    // of those picks are open.
    if (doOpen) for (const id of doTeams.keys()) ranges.set(id, [1, doTeams.size]);
  }

  const allFinal = populated && !doOpen && games.every((g) => finalChoice.has(g.key));
  const live = views.some((v) => v.status === 'live') || [...doTeams.values()].some((t) => Object.values(t.weekLive).some(Boolean));
  const phase: DraftOrderResult['phase'] = !populated ? 'regular' : allFinal ? 'final' : 'playoffs';

  // What has actually happened — only games already final.
  const actualStatus = evaluate(finalChoice).status;

  const picks: DraftPick[] = projectedOrder.map((p, i) => {
    const r = recs.get(p.id)!;
    const range = ranges.get(p.id) ?? null;
    const set = phase === 'final' || (range != null && range[0] === range[1]);
    const real = actualStatus.get(p.id) ?? p.status;
    const dt = doTeams.get(p.id);
    const status = dt
      ? populated ? `Draft Order Playoffs: ${dt.total.toFixed(2)} pts` : `Projected for Draft Order Playoffs (+${dt.bonus})`
      : !populated
      ? real === 'In playoffs' ? 'Projected playoff team' : 'Projected to miss playoffs'
      : real === 'In playoffs' ? 'Alive' : real;
    return {
      pick: i + 1, id: r.id, name: r.name,
      record: recordStr(r.w, r.l, r.t), pct: Math.round(winPct(r) * 1000) / 1000,
      pointsFor: r.pf, pointsAgainst: r.pa,
      divisionRecord: recordStr(r.dw, r.dl, r.dt),
      seed: seedOf.get(r.id) ?? null,
      status,
      set, range: phase === 'playoffs' ? range : null, tiebreak: null,
    };
  });
  // Label ties broken between neighbours on the same record — only within one
  // group (the worst-record pool, or one MMH playoff round), never across.
  const groupOf = (i: number) =>
    rules.format === 'top3' ? (i < picks.length - 3 ? 'pool' : `top-${i}`) : projectedOrder[i].status;
  for (let i = 0; i < picks.length - 1; i++) {
    if (groupOf(i) !== groupOf(i + 1)) continue;
    const a = recs.get(picks[i].id)!, b = recs.get(picks[i + 1].id)!;
    const dt = doTeams.get(a.id);
    if (dt) { picks[i].tiebreak = dt.tiebreak; continue; }
    if (winPct(a) === winPct(b)) picks[i].tiebreak = draftCompare(a, b)[1];
  }

  return {
    league: code,
    leagueName: String(league.name ?? code.toUpperCase()),
    season,
    draftName: rules.draftName,
    phase,
    regularSeasonWeeks: lastRegular,
    weeksPlayed,
    playoffWeeks,
    live,
    seedingWarnings,
    rules: rules.rules,
    picks,
    games: views,
  };
}
