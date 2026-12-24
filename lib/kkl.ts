/** KKL keeper rules (Article IX of the KKL bylaws). */

export const MAX_KEEPERS = 6;
const UNDRAFTED_ROUND = 12;

export interface KeeperInput {
  /**
   * Pick used on the player this season, "7.08". Blank if nobody drafted him.
   * Next year's cost counts from this pick even if he was a keeper who had to
   * move up a round (commissioner's ruling, Dec 2026).
   */
  acquired: string;
  /** Keeper years left, this season included. 0 means he hasn't been kept yet. */
  contractYear: number;
  isRookie: boolean;
}

export type KeeperTerms = { eligible: true; round: number; years: number } | { eligible: false; reason: string };

/** Next season's keeper round, and years left with next season included. */
export function keeperTerms(p: KeeperInput): KeeperTerms {
  const drafted = parseInt(p.acquired, 10) || 0;
  if (drafted >= 1 && drafted <= 3) return { eligible: false, reason: 'Round 1 to 3 pick' };
  const years = p.contractYear ? p.contractYear - 1 : 3;
  if (years <= 0) return { eligible: false, reason: 'Out of keeper years' };
  const round = !drafted ? UNDRAFTED_ROUND : p.isRookie ? drafted : drafted - 2;
  return { eligible: true, round, years };
}
