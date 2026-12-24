/** BSB keeper rules (Articles VI, VIII and XII of the BSB bylaws). */

// Commissioner's ruling, Dec 2026: 5 from the active roster plus 2 still on
// taxi. The 2 can't be used for active players.
export const MAX_ACTIVE_KEEPERS = 5;
export const MAX_TAXI_KEEPERS = 2;

export interface KeeperInput {
  /** Pick used on the player this season, "21.15". Blank if nobody drafted him. */
  acquired: string;
  /** Keeper years left, this season included. 0 means he hasn't been kept yet. */
  contractYear: number;
  /** "K13" for a keeper, "TS12" for a player carried over on the taxi squad. */
  contractInfo: string;
  isTaxi: boolean;
}

export type KeeperTerms =
  /** `up` is how many rounds he moves up; `years` includes next season. */
  | { eligible: true; round: number; up: number; years: number }
  | { eligible: false; reason: string };

/** Next season's keeper round: up 2 the first year, 3 the second, 4 the last. */
export function keeperTerms(p: KeeperInput): KeeperTerms {
  const drafted = parseInt(p.acquired, 10) || 0;
  if (!drafted) return { eligible: false, reason: 'Undrafted' };
  if (drafted <= 5) return { eligible: false, reason: 'Round 1 to 5 pick' };
  // Years run down every season, on taxi or not (commissioner's ruling, Dec 2026).
  const years = p.contractYear ? p.contractYear - 1 : 3;
  if (years <= 0) return { eligible: false, reason: 'Out of keeper years' };
  // A player who has never been promoted keeps his round. Promoted since last
  // season ("TS" but off taxi): the first-year 2 rounds, as in the Article VIII
  // example, however many years he has left.
  const up = p.isTaxi ? 0 : p.contractInfo.startsWith('TS') ? 2 : 5 - years;
  return { eligible: true, round: Math.max(1, drafted - up), up, years };
}
