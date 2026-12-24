/** MMH rules shared by its tools. Article numbers refer to the MMH bylaws. */

export const SALARY_CAP = 1200; // Article IX
export const IR_SHARE = 0.5; // Article XIII: IR players count at half salary

export interface KeeperInput {
  position: string;
  salary: number;
  /** MFL contractStatus, the league's "Base" column: "$24", or blank for in-season pickups. */
  contractStatus: string;
  /** Keeper years left, this season included. 0 means the player hasn't been kept yet. */
  contractYear: number;
  isTaxi: boolean;
  isIR: boolean;
}

export const baseOf = (p: Pick<KeeperInput, 'contractStatus'>) => parseFloat((p.contractStatus ?? '').replace(/[^0-9.]/g, '')) || 0;

/** What the player counts against the cap this season. */
export const capSalary = (p: KeeperInput) => (p.isTaxi ? 0 : (p.salary || 0) * (p.isIR ? IR_SHARE : 1));

/** Article XI: next season's keeper salary, and years left with next season included. */
export function keeperTerms(p: KeeperInput) {
  const years = p.contractYear ? p.contractYear - 1 : 3;
  if (years <= 0) return { eligible: false, years: 0, cost: 0 };
  if (p.isTaxi) return { eligible: true, years, cost: p.salary || 0 }; // no raise on the practice squad
  const minimum = p.position === 'PK' || p.position === 'K' ? 3 : 5;
  return { eligible: true, years, cost: Math.max(minimum, Math.ceil(Math.max(p.salary || 0, baseOf(p)) * 1.25)) };
}
