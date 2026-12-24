import fs from 'fs';
import path from 'path';
import { LEAGUES } from './leagues';

/**
 * Pictures for the Wall of Fame, read from the card folders when the site
 * builds, so a new file shows up on the next deploy.
 */
export interface Card {
  src: string;
  title: string;
  detail: string;
  /** League code, for champions. */
  league?: string;
}

// File name, without the extension: [player, team]. Includes the cards in
// cards/inactive, for when one comes back. A card missing from this list still
// shows, labelled by position only.
const PLAYERS: Record<string, [string, string]> = {
  '01-qb-jburrow': ['Joe Burrow', 'Bengals'],
  '02-rb-d-henry': ['Derrick Henry', 'Ravens'],
  '02-rb-jgibbs': ['Jahmyr Gibbs', 'Lions'],
  '03-wr-jsn': ['Jaxon Smith-Njigba', 'Seahawks'],
  '04-te-ilikely': ['Isaiah Likely', 'Giants'],
  '05-pk-sshrader': ['Spencer Shrader', 'Colts'],
  '06-dl-grousseau': ['Gregory Rousseau', 'Bills'],
  '06-dl-wanderson': ['Will Anderson Jr.', 'Texans'],
  '07-lb-ejones': ['Ernest Jones IV', 'Seahawks'],
  '08-db-ewilliams': ['Evan Williams', 'Packers'],
  '01-qb-bpurdy': ['Brock Purdy', '49ers'],
  '01-qb-c-williams': ['Caleb Williams', 'Bears'],
  '01-qb-cjstroud': ['C.J. Stroud', 'Texans'],
  '01-qb-jallen': ['Josh Allen', 'Bills'],
  '02-rb-jtaylor': ['Jonathan Taylor', 'Colts'],
  '02-rb-kyren': ['Kyren Williams', 'Rams'],
  '03-wr-jcoker': ['Jalen Coker', 'Panthers'],
  '03-wr-mcmillan': ['Tetairoa McMillan', 'Panthers'],
  '04-te-dschultz': ['Dalton Schultz', 'Texans'],
  '04-te-gkittle': ['George Kittle', '49ers'],
  '04-te-tjhock': ['T.J. Hockenson', 'Vikings'],
  '04-te-tmcbride': ['Trey McBride', 'Cardinals'],
  '05-pk-emcpherson': ['Evan McPherson', 'Bengals'],
  '05-pk-hbutker': ['Harrison Butker', 'Chiefs'],
  '05-pk-mgay': ['Matt Gay', 'Raiders'],
  '06-dl-byoung': ['Byron Young', 'Rams'],
  '06-dl-lvan-ness': ['Lukas Van Ness', 'Packers'],
  '06-dl-lwilliams': ['Leonard Williams', 'Seahawks'],
  '06-dl-tjwatt': ['T.J. Watt', 'Steelers'],
  '07-lb-dlloyd': ['Devin Lloyd', 'Panthers'],
  '07-lb-kmedrano': ['Kain Medrano', 'Commanders'],
  '08-db-dbanks': ['Deonte Banks', 'Giants'],
  '08-db-hmasses': ['Hezekiah Masses', 'Raiders'],
  '08-db-jholland': ['Jevon Holland', 'Giants'],
  '08-db-npritchett': ['Nehemiah Pritchett', 'Seahawks'],
  '08-db-thufanga': ['Talanoa Hufanga', 'Broncos'],
};

const POSITIONS: Record<string, string> = {
  qb: 'Quarterback', rb: 'Running back', wr: 'Wide receiver', te: 'Tight end', pk: 'Kicker',
  dl: 'Defensive line', lb: 'Linebacker', db: 'Defensive back',
};

function pictures(dir: string) {
  // The ignore comment stops the build from bundling all of public/ with the page.
  const full = path.join(/* turbopackIgnore: true */ process.cwd(), 'public', dir);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full).filter((f) => /^[^.].*\.(webp|png|jpe?g)$/i.test(f)).sort()
    .map((f) => ({ src: `/${dir}/${f}`, name: f.replace(/\.\w+$/, '') }));
}

/** Newest season first, then the leagues in site order. */
export function championCards(): Card[] {
  return LEAGUES.flatMap((l) =>
    pictures(`images/league/${l.code}/cards`).map(({ src, name }) => ({
      src,
      title: [name.match(/^\d{4}/)?.[0], l.code.toUpperCase(), 'champion'].filter(Boolean).join(' '),
      detail: l.name,
      league: l.code,
    })),
  ).sort((a, b) => (parseInt(b.title, 10) || 0) - (parseInt(a.title, 10) || 0));
}

/** The cards in the slider on the MFL homepages. Ones moved to cards/inactive are left out. */
export function playerCards(): Card[] {
  return pictures('images/shared/cards').map(({ src, name }) => {
    const position = POSITIONS[name.split('-')[1]] ?? '';
    const [player, team] = PLAYERS[name] ?? [];
    return player ? { src, title: player, detail: `${position}, ${team}` } : { src, title: position || 'Player card', detail: '' };
  });
}
