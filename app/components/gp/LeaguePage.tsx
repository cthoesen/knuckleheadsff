'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AlertOctagon, Check, ChevronDown, Copy, RefreshCw, Search } from 'lucide-react';
import { LEAGUES, getLeague } from '../../../lib/leagues';
import { copyText, formatFetched } from '../kff/SheetTools';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { SiteFooter } from './SiteFooter';
import { LeagueTabs, SiteHeader, SiteTabBar } from './SiteNav';

/** Parts shared by the per-league data pages (/draft-order, /standings, /rosters) and the league tools. */
export type LeaguePageKey = 'draft-order' | 'standings' | 'rosters';

export function useLeagueCode() {
  const code = String(useParams<{ league: string }>().league ?? '').toLowerCase();
  return { code, known: !!getLeague(code), CODE: code.toUpperCase() };
}

/** Loads JSON from one of our routes. A failed refresh keeps the data already on screen. */
export function useApi<T>(url: string, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error || 'No response from MFL');
      setData(json);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [url]);

  useEffect(() => {
    if (enabled) load();
    else setIsLoading(false);
  }, [enabled, load]);

  const refresh = () => { setRefreshing(true); load(); };
  return { data, error, isLoading, refreshing, load, refresh };
}

export const useLeagueData = <T,>(page: LeaguePageKey, code: string, known: boolean) => useApi<T>(`/api/${page}/${code}`, known);

export function PageShell({ children, section = 'tools' }: { children: React.ReactNode; section?: 'tools' | 'history' }) {
  return (
    <>
      <SiteHeader active={section} />
      <main id="main" className="mx-auto max-w-page px-4 pb-14 pt-5 md:px-8 md:pb-16 md:pt-8">{children}</main>
      <SiteFooter />
      <SiteTabBar active={section} />
    </>
  );
}

export function UnknownLeague({ page, code }: { page: LeaguePageKey; code: string }) {
  return (
    <PageShell>
      <h1 className="heading-2">No league called &ldquo;{code}&rdquo;</h1>
      <p className="mt-3 text-text-secondary">There are four. Pick one that exists.</p>
      <ul className="mt-6 grid max-w-xl gap-1">
        {LEAGUES.map((l) => (
          <li key={l.code}><a className="inline-block py-2 font-semibold text-link underline underline-offset-4 hover:text-link-hover" href={`/${page}/${l.code}`}>{l.name}</a></li>
        ))}
      </ul>
    </PageShell>
  );
}

export interface Fact { label: string; value: React.ReactNode }

/** Crest, title and the facts box, then the league's tabs. Tools have no tab of their own, so they leave `page` out. */
export function LeagueTitle({ page, code, title, teams, facts }: { page?: LeaguePageKey; code: string; title: string; teams?: number; facts?: Fact[] }) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <div className="flex items-center gap-4 md:gap-6">
          <img src={`/images/brand/crests/${code}-logo.svg`} alt="" width={96} height={96} className="size-16 shrink-0 md:size-24" />
          <div>
            <h1 className="heading-1">{title}</h1>
            <p className="mt-1 text-text-secondary">{getLeague(code)?.name}{teams ? `. ${teams} teams.` : ''}</p>
          </div>
        </div>
        {facts && (
          <dl className="grid w-full grid-cols-[auto_auto_1fr] border-2 border-input sm:w-auto">
            {facts.map((f, i) => (
              <div key={f.label} className={`px-2 py-2 min-[360px]:px-3 md:px-5 ${i ? 'border-l-2 border-input' : ''}`}>
                <dt className="text-[0.8125rem] text-text-secondary">{f.label}</dt>
                <dd className="num text-[0.9375rem] font-bold md:text-base">{f.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <div className="mt-5"><LeagueTabs league={code} active={page ?? ''} /></div>
    </>
  );
}

export function LoadingTable({ message }: { message: string }) {
  return (
    <>
      <p role="status" className="mt-6 text-text-secondary">{message}</p>
      <div aria-hidden className="mt-4 border-2 border-input">
        <div className="h-11 bg-table-head" />
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="flex h-11 items-center gap-6 border-t border-border px-4">
            <span className="h-3 w-5 bg-surface-raised" />
            <span className="h-3 bg-surface-raised" style={{ width: `${28 + ((i * 7) % 18)}%` }} />
          </div>
        ))}
      </div>
    </>
  );
}

const RefreshIcon = ({ spinning }: { spinning: boolean }) => (
  <RefreshCw aria-hidden className={spinning ? 'animate-spin motion-reduce:animate-none' : ''} />
);

/** Nothing loaded at all. */
export function LoadFailed({ what, error, refreshing, onRetry }: { what: string; error: string | null; refreshing: boolean; onRetry: () => void }) {
  return (
    <div role="alert" className="mt-6 border-2 border-destructive-text p-5">
      <p className="flex items-center gap-2 font-bold text-destructive-text"><AlertOctagon size={18} aria-hidden /> {what} didn&apos;t load.</p>
      <p className="mt-2 text-text-secondary">MFL may be busy. Wait a minute and try again. Details: {error}</p>
      <Button className="mt-4" onClick={onRetry} disabled={refreshing}><RefreshIcon spinning={refreshing} /> Try again</Button>
    </div>
  );
}

/** A refresh failed, but older data is still on screen. */
export function RefreshFailed({ what, error, fetchedAt }: { what: string; error: string | null; fetchedAt?: string }) {
  if (!error) return null;
  return (
    <p role="alert" className="mt-4 flex items-start gap-2 font-semibold text-destructive-text">
      <AlertOctagon size={18} aria-hidden className="mt-0.5 shrink-0" />
      <span>The refresh failed, so {what}{fetchedAt ? ` from ${formatFetched(fetchedAt)}` : ''}. {error}</span>
    </p>
  );
}

export function SearchField({ id, label, placeholder, value, onChange }: { id: string; label: string; placeholder: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[0.875rem] font-semibold text-text-secondary">{label}</label>
      <div className="relative">
        <Search size={17} aria-hidden className="pointer-events-none absolute left-3 top-3.5 text-muted-foreground" />
        <Input id={id} type="search" autoComplete="off" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} className="pl-9" />
      </div>
    </div>
  );
}

/** A box of labeled numbers. `bad` numbers also need words saying what is wrong. */
export function Figures({ items }: { items: { label: string; value: React.ReactNode; note?: string; bad?: boolean }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-0.5 border-2 border-input bg-input lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
      {items.map((f) => (
        <div key={f.label} className="bg-background px-3 py-2.5 md:px-4 max-lg:last:odd:col-span-2">
          <dt className="text-[0.875rem] text-text-secondary">{f.label}</dt>
          <dd className={`num text-xl font-bold ${f.bad ? 'text-destructive-text' : ''}`}>{f.value}</dd>
          {f.note && <dd className={`num text-[0.875rem] ${f.bad ? 'font-semibold text-destructive-text' : 'text-muted-foreground'}`}>{f.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function SelectField({ id, label, value, onChange, children }: { id: string; label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[0.875rem] font-semibold text-text-secondary">{label}</label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-11 w-full cursor-pointer appearance-none truncate border-2 border-input bg-card pl-3 pr-9 font-semibold"
        >
          {children}
        </select>
        <ChevronDown size={18} aria-hidden className="pointer-events-none absolute right-3 top-3.5" />
      </div>
    </div>
  );
}

export function LeagueSelect({ page, code }: { page: LeaguePageKey; code: string }) {
  const router = useRouter();
  return (
    <SelectField id="league" label="League" value={code} onChange={(l) => router.push(`/${page}/${l}`)}>
      {LEAGUES.map((l) => <option key={l.code} value={l.code}>{l.code.toUpperCase()}</option>)}
    </SelectField>
  );
}

export function RefreshButton({ refreshing, onClick }: { refreshing: boolean; onClick: () => void }) {
  return (
    <Button variant="outline" onClick={onClick} disabled={refreshing} className="max-sm:px-3">
      <RefreshIcon spinning={refreshing} /> <span className="max-sm:sr-only">Refresh</span>
    </Button>
  );
}

/** Primary action: puts a tab-separated table on the clipboard. */
export function CopyForExcel({ getText, what }: { getText: () => string; what: string }) {
  const [copied, setCopied] = useState<'ok' | 'failed' | null>(null);
  async function onCopy() {
    setCopied((await copyText(getText())) ? 'ok' : 'failed');
    setTimeout(() => setCopied(null), 2500);
  }
  return (
    <>
      <Button onClick={onCopy} className="max-sm:flex-1 max-[359px]:px-3 md:min-w-44">
        {copied === 'ok' ? <Check aria-hidden /> : <Copy aria-hidden />}
        {copied === 'ok' ? 'Copied' : copied === 'failed' ? 'Copy failed' : 'Copy for Excel'}
      </Button>
      <span role="status" className="sr-only">{copied === 'ok' ? `${what} copied.` : copied === 'failed' ? 'Your browser blocked the copy.' : ''}</span>
    </>
  );
}

/** A filter or view choice. The chosen one is olive with a check mark. */
export function ToggleChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`flex h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border-2 px-3.5 text-[0.9375rem] font-bold transition-colors duration-150 ${on ? 'border-wheat bg-practice-olive text-white' : 'border-input hover:bg-surface-raised'}`}
    >
      {on && <Check size={16} aria-hidden />}
      {children}
    </button>
  );
}

/** Table cell classes shared by the wide tables. */
export const th = 'h-11 px-3 xl:px-4 text-[0.9375rem] font-bold whitespace-nowrap';
export const tdWrap = 'h-11 px-3 py-1.5 xl:px-4'; // text that may wrap
export const td = `${tdWrap} whitespace-nowrap`;
export const showPoints = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
