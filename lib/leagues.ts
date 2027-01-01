/**
 * The four leagues: names, MFL links and tools. The homepage, the league hubs
 * and the draft order page all read from here.
 */
export type LeagueCode = 'kkl' | 'kdl' | 'mmh' | 'bsb';

export interface LeagueTool {
  name: string;
  desc: string;
  href?: string; // no href: announced, not built yet
}

export interface League {
  code: LeagueCode;
  name: string;
  teams: number;
  mflId: string;
  /** One line for the homepage card. */
  blurb: string;
  /** One line for the league hub. */
  tagline: string;
  tools: LeagueTool[];
  mflLinks: { label: string; href: string }[];
}

export const SEASON = '2026';
/** Keeper and tag tools plan for the season after this one. */
const NEXT_SEASON = Number(SEASON) + 1;
const MFL = `https://www47.myfantasyleague.com/${SEASON}`;
const mflOption = (id: string, o: string) => `${MFL}/options?L=${id}&O=${o}`;

const shared = (code: LeagueCode, draft: string): LeagueTool[] => [
  { name: 'Draft Order', desc: `Next season’s ${draft}, projected all season and live through the playoffs`, href: `/draft-order/${code}` },
  { name: 'Standings', desc: 'Current standings with team names, ready to copy into Excel', href: `/standings/${code}` },
  { name: 'Rosters', desc: 'Every team’s roster, one team or all, ready to copy into Excel', href: `/rosters/${code}` },
];
const bylaws = (code: LeagueCode, desc: string): LeagueTool => ({ name: 'League Constitution', desc, href: `/docs/${code}/${code}-bylaws.pdf` });

export const LEAGUES: League[] = [
  {
    code: 'kkl', name: 'Knuckleheads Keeper League', teams: 12, mflId: '45267',
    blurb: 'The original',
    tagline: 'Lock your keepers, win the offseason.',
    tools: [
      { name: 'Keeper Analyzer', desc: `Calculate keeper eligibility and draft costs for the ${NEXT_SEASON} season`, href: '/kkl-keeper' },
      { name: 'Keeper Board', desc: 'Every team’s declared keepers and the picks they consume', href: '/kkl-keepers' },
      { name: 'Trade Analyzer', desc: 'Evaluate trade proposals with keeper implications', href: '/kkl-trade' },
      ...shared('kkl', 'free agent draft order'),
      { name: 'Payouts', desc: 'The prize pool, how it splits, and who is in line for it', href: '/payouts/kkl' },
      bylaws('kkl', 'Official rules, scoring, and keeper regulations'),
      { name: 'Draft Assistant', desc: 'Live draft helper with player rankings and ADP tracking' },
    ],
    mflLinks: [
      { label: 'League homepage', href: `${MFL}/home/45267#0` },
      { label: 'Rosters', href: mflOption('45267', '17') },
      { label: 'Salaries', href: mflOption('45267', '07') },
      { label: 'Standings', href: mflOption('45267', '26') },
    ],
  },
  {
    code: 'kdl', name: 'Knuckleheads Dynasty League', teams: 12, mflId: '68756',
    blurb: 'Contracts',
    tagline: 'Contracts, caps, and crowns.',
    tools: [
      { name: 'Contract Manager', desc: 'Track contracts, tags (franchise/restricted), and free agents', href: '/kdl-contract' },
      { name: 'Unassigned Years', desc: 'Track waiver pickups that still need contract years assigned', href: '/kdl-years' },
      { name: 'Tag Calculator', desc: `Calculate franchise and restricted tag costs for the ${NEXT_SEASON} season`, href: '/kdl-tags' },
      { name: 'Dead Money Tracker', desc: `Track dead money penalties for the ${Number(SEASON) + 1} season from mid-season cuts`, href: '/kdl-dead-money' },
      { name: 'Trade Analyzer', desc: 'Evaluate trades with contract and cap implications', href: '/kdl-trade' },
      ...shared('kdl', 'rookie draft order'),
      { name: 'Payouts', desc: 'The prize pool, how it splits, and who is in line for it', href: '/payouts/kdl' },
      bylaws('kdl', 'Official rules, contract structure, and tag policies'),
    ],
    mflLinks: [
      { label: 'League homepage', href: `${MFL}/home/68756#0` },
      { label: 'Rosters', href: mflOption('68756', '07') },
      { label: 'Rookie draft results', href: mflOption('68756', '17') },
      { label: 'Standings', href: `${MFL}/standings?L=68756` },
    ],
  },
  {
    code: 'mmh', name: 'Monday Morning Hangover', teams: 12, mflId: '72966',
    blurb: 'Salary cap',
    tagline: 'Salary-cap warfare with a hangover.',
    tools: [
      { name: 'Salary Cap Manager', desc: `Track salaries, cap space, and ${NEXT_SEASON} keeper costs`, href: '/mmh-keeper' },
      { name: 'Trade Analyzer', desc: 'Evaluate trades with salary cap implications', href: '/mmh-trade' },
      ...shared('mmh', 'rookie draft order'),
      { name: 'Payouts', desc: 'The prize pool, how it splits, and who is in line for it', href: '/payouts/mmh' },
      bylaws('mmh', 'Official rules, salary structure, and roster limits'),
      { name: 'Contract Optimizer', desc: 'Maximize keeper value while staying under the cap' },
      { name: 'Auction Draft Tool', desc: 'Live auction helper with budget tracking' },
    ],
    mflLinks: [
      { label: 'League homepage', href: `${MFL}/home/72966#0` },
      { label: 'Rosters', href: mflOption('72966', '17') },
      { label: 'Salaries', href: mflOption('72966', '07') },
      { label: 'Standings', href: mflOption('72966', '26') },
    ],
  },
  {
    code: 'bsb', name: 'Blood, Sweat, and Beers', teams: 16, mflId: '62908',
    blurb: 'Keepers',
    tagline: 'Keepers, trades, and zero mercy.',
    tools: [
      { name: 'Keeper Analyzer', desc: `Calculate ${NEXT_SEASON} keeper costs with “The Accelerator” penalty`, href: '/bsb-keeper' },
      { name: 'Trade Analyzer', desc: 'Evaluate trades with keeper pick implications', href: '/bsb-trade' },
      { name: 'Draft Order Playoffs', desc: 'Live standings for the 8 non-playoff teams racing for next year’s first pick', href: '/bsb-draft-order' },
      ...shared('bsb', 'full first round'),
      { name: 'Payouts', desc: 'The prize pool, how it splits, and who is in line for it', href: '/payouts/bsb' },
      bylaws('bsb', 'Official rules, keeper penalties, and roster structure'),
      { name: 'Draft Strategy Tool', desc: 'Plan keeper decisions and draft pick allocations' },
      { name: 'Matchup Analyzer', desc: 'Weekly head-to-head matchup predictions' },
    ],
    mflLinks: [
      { label: 'League homepage', href: `${MFL}/home/62908#0` },
      { label: 'Rosters', href: mflOption('62908', '17') },
      { label: 'Draft picks', href: mflOption('62908', '07') },
      { label: 'Standings', href: mflOption('62908', '26') },
    ],
  },
];

export const getLeague = (code: string) => LEAGUES.find((l) => l.code === code);
