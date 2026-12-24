'use client';

import React, { useEffect, useState } from 'react';
import { Button } from '../ui/button';

interface Row { rank: number; franchiseId: string; team: string; wins: number; losses: number; ties: number; pointsFor: number }

const SHOWN = 6;
const points = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** The top of the current standings, at most a minute old. */
export function HubStandings({ league, teams }: { league: string; teams: number }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);

  function load() {
    setFailed(false);
    fetch(`/api/standings/${league}?view=hub`)
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok || !json.rows?.length) throw new Error();
        setRows(json.rows);
        setFailed(false); // an older failed request may have landed first
      })
      .catch(() => setFailed(true));
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [league]);

  const list: (Row | null)[] = rows ? rows.slice(0, SHOWN) : Array(SHOWN).fill(null);

  return (
    <section aria-labelledby="standings">
      <div className="flex items-end justify-between gap-4">
        <h2 id="standings" className="heading-3">Standings</h2>
        <a href={`/standings/${league}`} className="py-1 font-bold text-link underline underline-offset-4 hover:text-link-hover">All {teams} teams</a>
      </div>
      {failed ? (
        <div role="alert" className="mt-3 border-2 border-input p-4">
          <p className="font-bold">The standings didn&apos;t load.</p>
          <p className="mt-1 text-text-secondary">MFL may be busy. Wait a minute and try again.</p>
          <Button variant="outline" className="mt-3" onClick={load}>Try again</Button>
        </div>
      ) : (
        <table aria-busy={!rows} className="mt-3 w-full border-2 border-input">
          <thead className="bg-table-head text-[0.9375rem] text-table-head-foreground">
            <tr>
              <th scope="col" className="h-11 w-10 pl-3 text-left"><abbr title="Rank" className="no-underline">#</abbr></th>
              <th scope="col" className="px-2 text-left">Team</th>
              <th scope="col" className="px-2 text-right">W-L</th>
              <th scope="col" className="pl-2 pr-3 text-right"><abbr title="Points for" className="no-underline">PF</abbr></th>
            </tr>
          </thead>
          <tbody>
            {list.map((r, i) => (
              <tr key={r?.franchiseId ?? i} className="border-t border-border">
                <td className="num h-11 pl-3 text-muted-foreground">{r?.rank ?? i + 1}</td>
                <th scope="row" className="px-2 py-2 text-left font-semibold">
                  {r ? r.team : <span aria-hidden className="block h-3 bg-surface-raised" style={{ width: `${70 - ((i * 13) % 35)}%` }} />}
                </th>
                <td className="num whitespace-nowrap px-2 text-right font-bold">{r && `${r.wins}-${r.losses}${r.ties ? `-${r.ties}` : ''}`}</td>
                <td className="num whitespace-nowrap pl-2 pr-3 text-right text-text-secondary">{r && points(r.pointsFor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
