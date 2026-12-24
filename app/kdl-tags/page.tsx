'use client';

import React, { useMemo } from 'react';
import { LeagueTitle, LoadFailed, LoadingTable, PageShell, td, tdWrap, th, useApi } from '../components/gp/LeaguePage';
import { TagPlayer, tagGroups } from '../../lib/kdl';
import { dollars } from '../../lib/money';

const link = 'font-semibold text-link underline underline-offset-4 hover:text-link-hover';

export default function KDLTagsPage() {
  const { data, error, isLoading, refreshing, refresh } = useApi<{ season: number; players: TagPlayer[] }>('/api/kdl-tag-data');
  const groups = useMemo(() => tagGroups(data?.players ?? []), [data]);

  if (!data)
    return (
      <PageShell>
        <LeagueTitle code="kdl" title="KDL Tag Calculator" />
        {isLoading ? <LoadingTable message="Loading the week 12 salaries&hellip;" /> : <LoadFailed what="The tag prices" error={error} refreshing={refreshing} onRetry={refresh} />}
      </PageShell>
    );

  return (
    <PageShell>
      <LeagueTitle code="kdl" title={`${data.season + 1} KDL Tag Prices`} />
      <div className="mt-6 grid gap-8 lg:grid-cols-[3fr_2fr] lg:gap-14">
        <table className="w-full border-2 border-input">
          <caption className="sr-only">Tag prices by position</caption>
          <thead className="bg-table-head text-table-head-foreground">
            <tr>
              <th scope="col" className={`${th} text-left max-[359px]:px-2`}>Position</th>
              <th scope="col" className={`${th} text-right max-[359px]:px-2`}>Franchise</th>
              <th scope="col" className={`${th} text-right max-[359px]:px-2`}>Restricted</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g, i) => (
              <tr key={g.code} className={i ? 'border-t border-border' : ''}>
                <th scope="row" className={`${tdWrap} text-left font-semibold`}><a href={`#${g.code}`} className="underline-offset-4 hover:underline">{g.name}</a></th>
                <td className={`${td} num text-right text-lg font-bold`}>{dollars(Math.round(g.franchise))}</td>
                <td className={`${td} num text-right text-lg font-bold`}>{dollars(Math.round(g.restricted))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <section>
          <h2 className="heading-4 border-b-[3px] border-divider pb-2">How prices are set</h2>
          <ul className="mt-4 grid max-w-[56ch] list-disc gap-2.5 text-pretty pl-5 text-text-secondary marker:text-selected-mark">
            <li>Based on salaries at the end of week 12, {data.season}.</li>
            <li><b className="text-foreground">Franchise:</b> the average of the top 5 salaries at the position, or 120% of the player&apos;s own salary, whichever is more. One per team.</li>
            <li><b className="text-foreground">Restricted:</b> the average of the top 10, or 110% of the player&apos;s own salary, whichever is more.</li>
            <li>Prices here are the position averages. The <a href="/kdl-contract" className={link}>Contract Manager</a> works out the exact cost for each player.</li>
          </ul>
        </section>
      </div>

      <h2 className="heading-3 mt-12 border-b-[3px] border-divider pb-2">Top 10 salaries by position</h2>
      <div className="mt-6 grid gap-8 sm:grid-cols-2 xl:grid-cols-4">
        {groups.map((g) => (
          <section key={g.code} id={g.code} aria-label={g.name} className="scroll-mt-4">
            <h3 className="heading-5 mb-2">{g.name}</h3>
            <table className="w-full border-2 border-input">
              <thead className="sr-only"><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Salary</th></tr></thead>
              <tbody>
                {g.players.map((p, i) => (
                  <tr key={`${p.Player}-${i}`} className={i === 0 ? '' : i === 5 ? 'border-t-2 border-t-divider' : 'border-t border-border'}>
                    <td className="num h-10 w-10 pl-3 text-muted-foreground">{i + 1}</td>
                    <th scope="row" className="px-2 py-1.5 text-left font-semibold">{p.Player}</th>
                    <td className="num pr-3 text-right">{dollars(parseFloat(p.Salary) || 0)}</td>
                  </tr>
                ))}
                {g.players.length === 0 && <tr><td colSpan={3} className="p-3 text-text-secondary">No salaries at this position.</td></tr>}
              </tbody>
            </table>
          </section>
        ))}
      </div>
      <p className="mt-4 text-[0.9375rem] text-text-secondary">The gold line marks the top 5, which set the franchise price. All 10 set the restricted price.</p>
    </PageShell>
  );
}
