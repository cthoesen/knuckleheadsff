'use client';

import React, { useEffect } from 'react';
import { Check, CircleDashed, Radio, Trophy } from 'lucide-react';
import {
  CopyForExcel, Figures, LeagueTitle, LoadFailed, LoadingTable, PageShell, RefreshButton, RefreshFailed,
  td, tdWrap, th, useApi, useLeagueCode,
} from '../../components/gp/LeaguePage';
import { dollars } from '@/lib/money';
import {
  PAYOUTS, Place, PrizeStatus, RoundRules, SITE_FEES_TOTAL, TeamPrize, gameStatus, percentPrizes, prizePool, roundAwards, teamPrizes,
} from '@/lib/payouts';
import type { LeagueCode } from '@/lib/leagues';
import type { BracketGameView, DraftOrderResult } from '@/lib/draft-order';
import { formatFetched, toTsv } from '@/lib/sheet';

type Data = DraftOrderResult & { fetchedAt: string };

/** Who holds a prize: settled once its game is final, otherwise whoever leads or is projected. */
function holder(place: Place, data: Data) {
  const game = data.games.find((g) => g.label === (place === 'third' ? '3rd-place game' : 'Championship'));
  if (!game) return null;
  const won = game.home.id === game.winnerId ? game.home : game.away;
  const team = place !== 'runner-up' ? won : won === game.home ? game.away : game.home;
  return { team, status: data.phase === 'regular' ? ('projected' as const) : gameStatus(game, team.id) };
}

const STATUS: Record<PrizeStatus, { icon: typeof Check; label: string; className: string }> = {
  final: { icon: Check, label: 'Final', className: 'font-bold text-success' },
  leading: { icon: Radio, label: 'Leading now', className: 'font-semibold text-projected' },
  trailing: { icon: Radio, label: 'Trailing now', className: 'font-semibold text-projected' },
  open: { icon: CircleDashed, label: 'Not decided', className: 'text-text-secondary' },
  projected: { icon: CircleDashed, label: 'Projected', className: 'text-text-secondary' },
};

function Status({ status }: { status: PrizeStatus }) {
  const { icon: Icon, label, className } = STATUS[status];
  return <span className={`inline-flex items-center gap-1.5 ${className}`}><Icon size={16} aria-hidden className="shrink-0" /> {label}</span>;
}

const score = (n: number | null) => (n == null ? '-' : n.toFixed(2));

export default function PayoutsPage() {
  const { code, CODE } = useLeagueCode();
  const rules = PAYOUTS[code as LeagueCode] as (typeof PAYOUTS)[LeagueCode] | undefined; // the address can name anything
  const { data, error, isLoading, refreshing, load, refresh } = useApi<Data>(`/api/draft-order/${code}`, !!rules);

  const live = !!data?.live;
  useEffect(() => {
    if (!live) return;
    const id = setInterval(load, 120_000);
    return () => clearInterval(id);
  }, [live, load]);

  if (!rules)
    return (
      <PageShell>
        <h1 className="heading-2">No payouts page for &ldquo;{CODE}&rdquo;</h1>
        <p className="mt-3 text-text-secondary">
          Pick a league:{' '}
          {Object.keys(PAYOUTS).map((l, i) => (
            <React.Fragment key={l}>{i > 0 && ', '}<a href={`/payouts/${l}`} className="inline-block py-2 font-semibold text-link underline underline-offset-4 hover:text-link-hover">{l.toUpperCase()}</a></React.Fragment>
          ))}
        </p>
      </PageShell>
    );

  const { collected, siteFee, pool } = prizePool(rules);
  const title = `${rules.season} ${CODE} Payouts`;

  const poolSection = (
    <section className="mt-10">
      <h2 className="heading-3 border-b-[3px] border-divider pb-2">Where the money comes from</h2>
      <div className="mt-5">
        <Figures
          items={[
            { label: 'Entry fees', value: dollars(collected), note: `${dollars(rules.entryFee)} x ${rules.teams} teams` },
            { label: 'MFL site fee', value: `-${dollars(siteFee)}`, note: 'One fourth of the bill' },
            { label: 'Prize pool', value: dollars(pool), note: 'All of it is paid out' },
          ]}
        />
      </div>
      {rules.kind === 'rounds' && <AwardSchedule rules={rules} pool={pool} />}
      <p className="mt-4 max-w-[60ch] text-pretty text-text-secondary">
        MFL charged {dollars(SITE_FEES_TOTAL)} for all four Knuckleheads leagues in {rules.season}, with a discount for having more than one.
        The total is split evenly so every league shares the savings. The {rules.kind === 'rounds' ? 'prize amounts' : 'percentages'} are set in {rules.bylaws} of the{' '}
        <a href={`/docs/${code}/${code}-bylaws.pdf`} target="_blank" rel="noopener noreferrer" className="font-semibold text-link underline underline-offset-4 hover:text-link-hover">
          league constitution<span className="sr-only"> (PDF, opens in a new tab)</span>
        </a>.
      </p>
    </section>
  );

  if (!data)
    return (
      <PageShell>
        <LeagueTitle code={code} title={title} />
        {isLoading
          ? <LoadingTable message="Pulling the bracket from MFL&hellip;" />
          : <LoadFailed what="The bracket" error={error} refreshing={refreshing} onRetry={refresh} />}
        {!isLoading && poolSection}
      </PageShell>
    );

  // After rollover MFL may already be on a new season while these amounts are still last year's.
  const sameSeason = data.season === rules.season;
  const places = rules.kind === 'percent' ? percentPrizes(rules).map((p) => ({ ...p, h: sameSeason ? holder(p.place, data) : null })) : [];
  const teams = rules.kind === 'rounds' && sameSeason ? teamPrizes(rules, data) : [];
  const statuses = rules.kind === 'percent' ? places.map((p) => p.h?.status) : teams.map((x) => x.status);
  const settled = statuses.length > 0 && statuses.every((s) => s === 'final');
  const anyLive = statuses.some((s) => s === 'leading' || s === 'trailing');

  const done = (s?: PrizeStatus) => (s === 'final' ? 'Final' : 'Not final');
  const copyRows = () =>
    rules.kind === 'percent'
      ? toTsv(['Place', 'Team', 'Share', 'Prize', 'Status'], places.map((r) => [r.label, r.h?.team.name ?? '', `${r.percent}%`, r.amount.toFixed(2), done(r.h?.status)]))
      : toTsv(['Team', 'Won for', 'Prize', 'Status'], teams.map((x) => [x.name, x.earned.map((e) => e.label).join(', '), x.total.toFixed(2), done(x.status)]));

  const matchup = (g: BracketGameView) => `${g.home.name} ${score(g.home.score)}, ${g.away.name} ${score(g.away.score)}`;

  return (
    <PageShell>
      <LeagueTitle
        code={code}
        title={title}
        teams={rules.teams}
        facts={[
          { label: 'Prize pool', value: dollars(pool) },
          { label: 'Status', value: <span className={settled ? 'text-success' : 'text-projected'}>{settled ? 'Final' : anyLive ? 'Live' : 'Not final'}</span> },
          { label: 'Pulled from MFL', value: formatFetched(data.fetchedAt) },
        ]}
      />
      <RefreshFailed what="this is the bracket" error={error} fetchedAt={data.fetchedAt} />

      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <p className="max-w-[56ch] text-pretty text-text-secondary">
          {!sameSeason
            ? `MFL has moved on to ${data.season}. These are the ${rules.season} amounts.`
            : settled
            ? 'The games are final and these are the prizes.'
            : data.phase === 'regular'
            ? 'Projected from the standings, with the better seed winning every playoff game.'
            : 'Teams below can still change places until their games are final. Updates every two minutes during games.'}
        </p>
        <div className="flex gap-3 max-sm:w-full">
          <RefreshButton refreshing={refreshing} onClick={refresh} />
          <CopyForExcel getText={copyRows} what="Payouts" />
        </div>
      </div>

      {rules.kind === 'percent' ? <PlacePrizes rows={places} pool={pool} /> : teams.length > 0 && <TeamPrizes rows={teams} pool={pool} />}

      {sameSeason && data.phase !== 'regular' && (
        <dl className="mt-4 grid gap-1 text-[0.9375rem] text-text-secondary">
          {data.games.filter((g) => g.label === 'Championship' || g.label === '3rd-place game').map((g) => (
            <div key={g.key} className="flex flex-wrap gap-x-2">
              <dt className="font-semibold">{g.label}, week {g.week}:</dt>
              <dd className="num">{matchup(g)}</dd>
            </div>
          ))}
        </dl>
      )}

      {poolSection}
    </PageShell>
  );
}

type PlaceRow = ReturnType<typeof percentPrizes>[number] & { h: ReturnType<typeof holder> };

/** KKL and KDL: one prize for each of the top three places. */
function PlacePrizes({ rows, pool }: { rows: PlaceRow[]; pool: number }) {
  return (
    <section aria-label="Prizes" className="mt-5 border-2 border-input">
      <ol className="md:hidden">
        {rows.map((r, i) => (
          <li key={r.place} className={`px-3 py-3 ${i ? 'border-t border-border' : ''}`}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold text-text-secondary">{r.label} <span className="num font-normal">({r.percent}%)</span></span>
              <span className="num text-xl font-bold">{dollars(r.amount)}</span>
            </div>
            {r.h && <p className="mt-0.5 break-words text-lg font-bold leading-snug">{r.h.team.name}</p>}
            {r.h && <p className="mt-1 text-[0.9375rem]"><Status status={r.h.status} /></p>}
          </li>
        ))}
      </ol>
      <table className="hidden w-full border-collapse md:table">
        <thead className="bg-table-head text-table-head-foreground">
          <tr>
            <th scope="col" className={`${th} text-left`}>Place</th>
            <th scope="col" className={`${th} text-left`}>Team</th>
            <th scope="col" className={`${th} text-left`}>Status</th>
            <th scope="col" className={`${th} text-right`}>Share</th>
            <th scope="col" className={`${th} text-right`}>Prize</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.place} className={i ? 'border-t border-border' : ''}>
              <th scope="row" className={`${td} text-left font-semibold`}>
                <span className="inline-flex items-center gap-2">
                  {r.place === 'champion' && <Trophy size={17} aria-hidden className="text-projected" />}{r.label}
                </span>
              </th>
              <td className={`${tdWrap} font-bold`}>{r.h?.team.name ?? '-'}</td>
              <td className={td}>{r.h ? <Status status={r.h.status} /> : '-'}</td>
              <td className={`${td} num text-right text-text-secondary`}>{r.percent}%</td>
              <td className={`${td} num text-right text-lg font-bold`}>{dollars(r.amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-t-divider">
            <th scope="row" colSpan={3} className={`${td} text-left font-bold`}>Total</th>
            <td className={`${td} num text-right text-text-secondary`}>100%</td>
            <td className={`${td} num text-right text-lg font-bold`}>{dollars(pool)}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
}

/** MMH and BSB: each team's prizes added up, biggest first. */
function TeamPrizes({ rows, pool }: { rows: TeamPrize[]; pool: number }) {
  const sure = (x: TeamPrize) => (x.status === 'final' || x.status === 'projected' ? null : `${dollars(x.guaranteed)} guaranteed`);
  return (
    <section aria-label="Prizes" className="mt-5 border-2 border-input">
      <ul className="md:hidden">
        {rows.map((x, i) => (
          <li key={x.id} className={`px-3 py-3 ${i ? 'border-t border-border' : ''}`}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 break-words text-lg font-bold leading-snug">{x.name}</span>
              <span className="num text-xl font-bold">{dollars(x.total)}</span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-3 text-[0.9375rem]">
              <Status status={x.status} />
              {sure(x) && <span className="num text-[0.875rem] text-muted-foreground">{sure(x)}</span>}
            </div>
            <Earned x={x} />
          </li>
        ))}
      </ul>
      <table className="hidden w-full border-collapse md:table">
        <thead className="bg-table-head text-table-head-foreground">
          <tr>
            <th scope="col" className={`${th} text-left`}>Team</th>
            <th scope="col" className={`${th} text-left`}>Won for</th>
            <th scope="col" className={`${th} text-left`}>Status</th>
            <th scope="col" className={`${th} text-right`}>Prize</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((x, i) => (
            <tr key={x.id} className={`align-top ${i ? 'border-t border-border' : ''}`}>
              <th scope="row" className={`${tdWrap} py-2.5 text-left font-bold`}>{x.name}</th>
              <td className={`${tdWrap} py-2.5`}><Earned x={x} /></td>
              <td className={`${td} py-2.5`}><Status status={x.status} /></td>
              <td className={`${td} num py-2.5 text-right`}>
                <span className="text-lg font-bold">{dollars(x.total)}</span>
                {sure(x) && <span className="block text-[0.875rem] text-muted-foreground">{sure(x)}</span>}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-t-divider">
            <th scope="row" colSpan={3} className={`${td} text-left font-bold`}>Total</th>
            <td className={`${td} num text-right text-lg font-bold`}>{dollars(pool)}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
}

const Earned = ({ x }: { x: TeamPrize }) => (
  <ul className="mt-1 text-[0.9375rem] text-text-secondary md:mt-0">
    {x.earned.map((e) => <li key={e.label}>{e.label} <span className="num">{dollars(e.amount)}</span></li>)}
  </ul>
);

/** What each round pays. */
function AwardSchedule({ rules, pool }: { rules: RoundRules; pool: number }) {
  const { awards, leftover } = roundAwards(rules);
  return (
    <>
      <h3 className="mt-8 font-sans text-base font-bold">What each round pays</h3>
      <table className="mt-3 w-full max-w-[44rem] border-collapse border-2 border-input">
        <thead className="bg-table-head text-table-head-foreground">
          <tr>
            <th scope="col" className={`${th} text-left`}>Prize</th>
            <th scope="col" className={`${th} text-right`}>Teams</th>
            <th scope="col" className={`${th} text-right`}>Each</th>
            <th scope="col" className={`${th} text-right max-sm:hidden`}>Total</th>
          </tr>
        </thead>
        <tbody>
          {awards.map((a) => (
            <tr key={a.round} className="border-t border-border">
              <th scope="row" className={`${tdWrap} text-left font-semibold`}>{a.label}</th>
              <td className={`${td} num text-right text-text-secondary`}>{a.teams}</td>
              <td className={`${td} num text-right`}>{dollars(a.each)}</td>
              <td className={`${td} num text-right font-bold max-sm:hidden`}>{dollars(a.each * a.teams)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="max-sm:hidden">
          <tr className="border-t-2 border-t-divider">
            <th scope="row" colSpan={3} className={`${td} text-left font-bold`}>Total</th>
            <td className={`${td} num text-right font-bold`}>{dollars(pool)}</td>
          </tr>
        </tfoot>
      </table>
      <p className="mt-3 max-w-[60ch] text-pretty text-text-secondary">
        Prizes add up: a team collects one for every round it reaches.
        {leftover > 0 && ` The champion's prize includes the ${dollars(leftover)} left over after the set amounts.`}
      </p>
    </>
  );
}
