/** KDL rules shared by its tools. Article numbers refer to the KDL bylaws. */

export const SALARY_CAP = 1000; // Article VII
export const YEARS_CAP = 65; // Article VIII

/** Article XIX: least dead money by years left when cut. */
export const DEAD_MONEY_MINIMUMS: Record<number, number> = { 2: 2, 3: 5, 4: 10, 5: 20 };

export interface TagPlayer { Player: string; Position: string; Salary: string }

export interface TagGroup {
  code: string;
  name: string;
  /** Ten highest salaries, highest first. */
  players: TagPlayer[];
  /** Average of the top 5 and the top 10, before rounding. */
  franchise: number;
  restricted: number;
}

const GROUP_NAMES: Record<string, string> = {
  QB: 'Quarterback', RB: 'Running back', WR: 'Wide receiver', TE: 'Tight end',
  PK: 'Kicker', LB: 'Linebacker', DL: 'Defensive line', DB: 'Defensive back',
};

export function positionGroup(pos: string) {
  if (pos === 'DT' || pos === 'DE') return 'DL';
  if (pos === 'CB' || pos === 'S') return 'DB';
  return pos;
}

const average = (ns: number[]) => (ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : 0);
const salaryOf = (p: TagPlayer) => parseFloat(p.Salary) || 0;

/** Tag baselines by position from the locked week 12 salaries. */
export function tagGroups(players: TagPlayer[]): TagGroup[] {
  return Object.entries(GROUP_NAMES).map(([code, name]) => {
    const top = players
      .filter((p) => {
        // Some snapshots carry the position only at the end of the name.
        const pos = p.Position && p.Position !== 'UNK' ? p.Position : (p.Player.split(' ').pop() ?? '').replace(/[^a-zA-Z]/g, '');
        return positionGroup(pos) === code;
      })
      .sort((a, b) => salaryOf(b) - salaryOf(a))
      .slice(0, 10);
    const salaries = top.map(salaryOf);
    return { code, name, players: top, franchise: average(salaries.slice(0, 5)), restricted: average(salaries) };
  });
}

/** Articles XIII and XIV: the position average or a raise, whichever is more. */
export function tagCosts(group: TagGroup | undefined, salary: number) {
  return {
    franchise: Math.round(Math.max(group?.franchise ?? 0, salary * 1.2)),
    restricted: Math.round(Math.max(group?.restricted ?? 0, salary * 1.1)),
  };
}

export function dollars(n: number) {
  const r = Math.round(n * 100) / 100;
  return `${r < 0 ? '-' : ''}$${Math.abs(r).toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(r) ? 0 : 2, maximumFractionDigits: 2 })}`;
}
