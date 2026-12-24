'use client';

import React, { useEffect } from 'react';
import { CircleDashed, Lock, Radio } from 'lucide-react';
import { LeagueTitle, LoadFailed, LoadingTable, PageShell, RefreshButton, RefreshFailed, showPoints as show, td, tdWrap, th, useApi } from '../components/gp/LeaguePage';
import { formatFetched } from '../components/kff/SheetTools';

interface DoTeam {
  id: string;
  name: string;
  seed: number;
  record: string;
  bonus: number;
  weeks: Record<string, number | null>;
  weekLive: Record<string, boolean>;
  playoffPoints: number;
  total: number;
  pick: number;
  tiebreak: string | null;
}
interface PlayoffSeed { id: string; name: string; seed: number; record: string; divisionWinner: boolean }
interface DraftOrderData {
  season: string;
  regularSeasonWeeks: number;
  weeksPlayed: number;
  doWeeks: number[];
  fieldProjected: boolean;
  seedsProjected: boolean;
  inProgress: boolean;
  playoffTeams: PlayoffSeed[];
  teams: DoTeam[];
  fetchedAt: string;
}

const link = 'font-semibold text-link underline underline-offset-4 hover:text-link-hover';

function statusLine(d: DraftOrderData) {
  const [first, last] = [d.doWeeks[0], d.doWeeks[d.doWeeks.length - 1]];
  if (d.seedsProjected) return `Projected from the standings after week ${d.weeksPlayed}. Seeds and bonuses lock after week ${d.regularSeasonWeeks}, and scoring starts in week ${first}.`;
  if (!d.teams.some((t) => d.doWeeks.some((w) => t.weeks[w] != null))) return `Seeds are set. Scoring starts in week ${first}, so this is each team's head start.`;
  if (d.inProgress) return `Weeks ${first}-${last} are under way. The order updates as scores come in.`;
  return `Final. This is the first-round order for the ${Number(d.season) + 1} draft.`;
}

export default function BsbDraftOrderPage() {
  const { data, error, isLoading, refreshing, load, refresh } = useApi<DraftOrderData>('/api/bsb-draft-order');

  // Refresh every two minutes while a scoring week is being played.
  const live = !!data?.teams.some((t) => Object.values(t.weekLive).some(Boolean));
  useEffect(() => {
    if (!live) return;
    const id = setInterval(load, 120_000);
    return () => clearInterval(id);
  }, [live, load]);

  if (!data)
    return (
      <PageShell>
        <LeagueTitle code="bsb" title="BSB Draft Order Playoffs" />
        {isLoading ? <LoadingTable message="Pulling scores from MFL&hellip;" /> : <LoadFailed what="The draft order" error={error} refreshing={refreshing} onRetry={refresh} />}
      </PageShell>
    );

  const projected = data.seedsProjected || data.fieldProjected;
  const [label, Icon, color] = !data.seedsProjected && !data.inProgress ? ['Final', Lock, ''] as const
    : projected ? ['Projected', CircleDashed, 'text-projected'] as const
      : live ? ['Live', Radio, 'text-success'] as const
        : ['Seeds set', Lock, ''] as const;
  const weeks = `${data.doWeeks[0]}-${data.doWeeks[data.doWeeks.length - 1]}`;
  const week = (t: DoTeam, w: number) =>
    t.weeks[w] == null ? '-' : t.weekLive[w] ? <span className="font-bold text-success">{show(t.weeks[w]!)}<span className="sr-only"> live</span></span> : show(t.weeks[w]!);

  return (
    <PageShell>
      <LeagueTitle
        code="bsb"
        title={`${data.season} BSB Draft Order Playoffs`}
        facts={[
          { label: 'Status', value: <span className={`inline-flex items-center gap-1.5 ${color}`}><Icon size={15} aria-hidden />{label}</span> },
          { label: 'Scoring weeks', value: weeks },
          { label: 'Pulled from MFL', value: formatFetched(data.fetchedAt) },
        ]}
      />
      <RefreshFailed what="this is the order" error={error} fetchedAt={data.fetchedAt} />
      <div className="mt-5 flex flex-col items-start gap-4 md:flex-row md:justify-between">
        <p className="max-w-[56ch] text-pretty text-text-secondary">{statusLine(data)}</p>
        <RefreshButton refreshing={refreshing} onClick={refresh} />
      </div>

      <section aria-label="Draft order" className="mt-5 border-2 border-input">
        <div aria-hidden className="grid grid-cols-[2rem_1fr_auto] gap-x-3 bg-table-head px-3 py-2 text-[0.875rem] font-bold text-table-head-foreground lg:hidden">
          <span className="text-right">Pick</span><span>Team</span><span>Total</span>
        </div>
        <ol className="lg:hidden">
          {data.teams.map((t, i) => (
            <li key={t.id} value={t.pick} className={`grid grid-cols-[2rem_1fr_auto] gap-x-3 px-3 py-2.5 ${i ? 'border-t border-border' : ''}`}>
              <span className="num text-right text-lg font-bold leading-6">{t.pick}</span>
              <span className="min-w-0 break-words font-bold leading-6">{t.name}</span>
              <span className="num text-right text-lg font-bold leading-6">{show(t.total)}</span>
              <span className="num col-span-2 col-start-2 mt-0.5 text-[0.9375rem] text-text-secondary">
                {data.doWeeks.filter((w) => t.weeks[w] != null).map((w) => <span key={w} className="mr-3 inline-block">Week {w}: {week(t, w)}</span>)}
                <span className="inline-block">Bonus: +{t.bonus}</span>
              </span>
              <span className="num col-span-2 col-start-2 text-[0.875rem] text-muted-foreground">
                Seed {t.seed}, {t.record}
                {t.tiebreak && <span className="block">Ahead on {t.tiebreak}</span>}
              </span>
            </li>
          ))}
        </ol>
        <table className="hidden w-full border-collapse lg:table">
          <thead className="bg-table-head text-table-head-foreground">
            <tr>
              <th scope="col" className={`${th} w-20 text-right`}>Pick</th>
              <th scope="col" className={`${th} text-left`}>Team</th>
              <th scope="col" className={`${th} text-right`}>Seed</th>
              <th scope="col" className={`${th} text-right`}>Record</th>
              {data.doWeeks.map((w) => <th key={w} scope="col" className={`${th} text-right`}>Week {w}</th>)}
              <th scope="col" className={`${th} text-right`}>Points</th>
              <th scope="col" className={`${th} text-right`}>Bonus</th>
              <th scope="col" className={`${th} text-right`}>Total</th>
            </tr>
          </thead>
          <tbody>
            {data.teams.map((t, i) => (
              <tr key={t.id} className={`${i ? 'border-t border-border' : ''} transition-colors duration-150 hover:bg-surface-raised`}>
                <td className={`${td} num text-right font-bold`}>{t.pick}</td>
                <th scope="row" className={`${tdWrap} text-left font-semibold`}>
                  {t.name}
                  {t.tiebreak && <span className="block text-[0.8125rem] font-normal text-muted-foreground">ahead on {t.tiebreak}</span>}
                </th>
                <td className={`${td} num text-right text-text-secondary`}>{t.seed}</td>
                <td className={`${td} num text-right text-text-secondary`}>{t.record}</td>
                {data.doWeeks.map((w) => <td key={w} className={`${td} num text-right`}>{week(t, w)}</td>)}
                <td className={`${td} num text-right`}>{show(t.playoffPoints)}</td>
                <td className={`${td} num text-right text-text-secondary`}>+{t.bonus}</td>
                <td className={`${td} num text-right text-lg font-bold`}>{show(t.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="mt-3 text-[0.875rem] text-muted-foreground">
        These are picks 1-{data.teams.length}. The whole first round is on the <a href="/draft-order/bsb" className={link}>Draft Order</a> page.
      </p>

      <div className="mt-12 grid gap-10 lg:grid-cols-2">
        <section>
          <h2 className="heading-3 border-b-[3px] border-divider pb-2">How it works</h2>
          <ul className="mt-5 grid max-w-[56ch] list-disc gap-2.5 text-pretty pl-5 text-text-secondary marker:text-selected-mark">
            <li>The 8 teams that miss the playoffs add up their points from weeks {weeks}. There are no head-to-head games.</li>
            <li>Each team gets a one-time bonus by regular-season seed: 0 for seed 9, 10 for seed 10, up to 70 for seed 16. Seeds go by record, then points scored.</li>
            <li>The highest total gets the first pick next season, and so on down.</li>
            <li>Ties go to the best week, then second-best, then third-best, then the top single-player score in a week.</li>
          </ul>
        </section>
        <section>
          <h2 className="heading-3 border-b-[3px] border-divider pb-2">{data.fieldProjected ? 'Projected playoff teams' : 'Playoff teams'}</h2>
          <ol className="mt-3">
            {data.playoffTeams.map((p, i) => (
              <li key={p.id} value={p.seed} className={`grid grid-cols-[1.5rem_1fr_auto] gap-x-3 py-2 ${i ? 'border-t border-border' : ''}`}>
                <span className="num text-right text-muted-foreground">{p.seed}</span>
                <span className="min-w-0 break-words font-semibold">{p.name}{p.divisionWinner && <span className="block text-[0.875rem] font-normal text-text-secondary">Division winner</span>}</span>
                <span className="num text-text-secondary">{p.record}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </PageShell>
  );
}
