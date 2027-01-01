'use client';

import React, { useEffect } from 'react';
import { Check, CircleDashed, Radio, Trophy } from 'lucide-react';
import {
  CopyForExcel, Figures, LeagueTitle, LoadFailed, LoadingTable, PageShell, RefreshButton, RefreshFailed,
  td, tdWrap, th, useApi, useLeagueCode,
} from '../../components/gp/LeaguePage';
import { dollars } from '@/lib/money';
import { PAYOUTS, Place, SITE_FEES_TOTAL, prizePool } from '@/lib/payouts';
import type { LeagueCode } from '@/lib/leagues';
import type { BracketGameView, DraftOrderResult } from '@/lib/draft-order';
import { formatFetched, toTsv } from '@/lib/sheet';

type Data = DraftOrderResult & { fetchedAt: string };

/** Who holds a prize: settled once its game is final, otherwise whoever leads or is projected. */
function holder(place: Place, data: Data) {
  const game = data.games.find((g) => g.label === (place === 'third' ? '3rd-place game' : 'Championship'));
  if (!game) return null;
  const won = game.home.id === game.winnerId ? game.home : game.away;
  const lost = won === game.home ? game.away : game.home;
  const [team, other] = place === 'runner-up' ? [lost, won] : [won, lost];
  // Before kickoff nobody leads, so a finalist is only a contender.
  const level = game.status === 'live' && team.score === other.score;
  return { game, team, other, status: level ? ('upcoming' as const) : game.status };
}

function Status({ place, h, phase }: { place: Place; h: NonNullable<ReturnType<typeof holder>>; phase: Data['phase'] }) {
  if (h.status === 'final') return <span className="inline-flex items-center gap-1.5 font-bold text-success"><Check size={16} aria-hidden className="shrink-0" /> Final</span>;
  if (h.status === 'live')
    return (
      <span className="inline-flex items-center gap-1.5 font-semibold text-projected">
        <Radio size={16} aria-hidden className="shrink-0" /> {place === 'runner-up' ? 'Trailing now' : 'Leading now'}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5 text-text-secondary">
      <CircleDashed size={16} aria-hidden className="shrink-0" /> {phase === 'regular' ? 'Projected' : 'Not decided'}
    </span>
  );
}

const score = (n: number | null) => (n == null ? '-' : n.toFixed(2));

export default function PayoutsPage() {
  const { code, CODE } = useLeagueCode();
  const rules = PAYOUTS[code as LeagueCode];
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
        <h1 className="heading-2">No payouts page for &ldquo;{CODE}&rdquo; yet</h1>
        <p className="mt-3 text-text-secondary">
          KKL is the first one up. <a href="/payouts/kkl" className="font-semibold text-link underline underline-offset-4 hover:text-link-hover">See the KKL payouts</a>.
        </p>
      </PageShell>
    );

  const { collected, siteFee, pool, prizes } = prizePool(rules);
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
      <p className="mt-4 max-w-[60ch] text-pretty text-text-secondary">
        MFL charged {dollars(SITE_FEES_TOTAL)} for all four Knuckleheads leagues in {rules.season}, with a discount for having more than one.
        The total is split evenly so every league shares the savings. The percentages are set in {rules.bylaws} of the{' '}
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
  const rows = prizes.map((p) => ({ ...p, h: sameSeason ? holder(p.place, data) : null }));
  const settled = rows.every((r) => r.h?.status === 'final');
  const anyLive = rows.some((r) => r.h?.status === 'live');

  const copyRows = () =>
    toTsv(['Place', 'Team', 'Share', 'Prize', 'Status'], rows.map((r) => [
      r.label, r.h?.team.name ?? '', `${r.percent}%`, r.amount.toFixed(2), r.h?.status === 'final' ? 'Final' : 'Not final',
    ]));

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

      <section aria-label="Prizes" className="mt-5 border-2 border-input">
        <ol className="md:hidden">
          {rows.map((r, i) => (
            <li key={r.place} className={`px-3 py-3 ${i ? 'border-t border-border' : ''}`}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold text-text-secondary">{r.label} <span className="num font-normal">({r.percent}%)</span></span>
                <span className="num text-xl font-bold">{dollars(r.amount)}</span>
              </div>
              {r.h && <p className="mt-0.5 break-words text-lg font-bold leading-snug">{r.h.team.name}</p>}
              {r.h && <p className="mt-1 text-[0.9375rem]"><Status place={r.place} h={r.h} phase={data.phase} /></p>}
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
                <td className={td}>{r.h ? <Status place={r.place} h={r.h} phase={data.phase} /> : '-'}</td>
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
