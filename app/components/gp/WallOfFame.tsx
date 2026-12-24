'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { Card } from '@/lib/cards';
import { LEAGUES } from '@/lib/leagues';
import { ToggleChip } from './LeaguePage';

type Open = { cards: Card[]; index: number };

const iconButton = 'flex size-12 shrink-0 cursor-pointer items-center justify-center border-2 border-input bg-background transition-colors duration-150 hover:bg-surface-raised';

export function WallOfFame({ champions, players }: { champions: Card[]; players: Card[] }) {
  const [league, setLeague] = useState('all');
  const [open, setOpen] = useState<Open | null>(null);
  const shown = league === 'all' ? champions : champions.filter((c) => c.league === league);

  return (
    <>
      <section aria-labelledby="champions" className="mt-10">
        <h2 id="champions" className="heading-2">League champions</h2>
        <div role="group" aria-label="League" className="mt-4 flex flex-wrap gap-2">
          <ToggleChip on={league === 'all'} onClick={() => setLeague('all')}>All</ToggleChip>
          {LEAGUES.map((l) => (
            <ToggleChip key={l.code} on={league === l.code} onClick={() => setLeague(l.code)}>{l.code.toUpperCase()}</ToggleChip>
          ))}
        </div>
        <ul className="mt-5 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((c, i) => (
            <li key={c.src}>
              <button type="button" onClick={() => setOpen({ cards: shown, index: i })} className="group block w-full cursor-pointer text-left">
                <span className="relative block aspect-[7/4] border-2 border-input bg-card transition-colors duration-150 group-hover:border-wheat">
                  <Image src={c.src} alt="" fill loading={i < 6 ? 'eager' : 'lazy'} sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw" className="object-contain" />
                </span>
                <span className="mt-2.5 flex items-center gap-3">
                  <img src={`/images/brand/crests/${c.league}-logo.svg`} alt="" width={40} height={40} className="size-10 shrink-0" />
                  <span>
                    <span className="block font-bold leading-tight group-hover:underline group-hover:underline-offset-4">{c.title}</span>
                    <span className="mt-0.5 block text-[0.875rem] text-text-secondary">{c.detail}</span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="players" className="mt-16">
        <h2 id="players" className="heading-2">Player cards</h2>
        <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:gap-x-6 lg:grid-cols-5">
          {players.map((c, i) => (
            <li key={c.src}>
              <button type="button" onClick={() => setOpen({ cards: players, index: i })} className="group block w-full cursor-pointer text-left">
                {/* The pictures are wider than the card itself; this crops to the card. */}
                <span className="relative block aspect-[5/7] overflow-hidden border-2 border-input transition-colors duration-150 group-hover:border-wheat">
                  <Image src={c.src} alt="" fill sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 80vw" className="object-cover" />
                </span>
                <span className="mt-2 block font-bold leading-tight group-hover:underline group-hover:underline-offset-4">{c.title}</span>
                {c.detail && <span className="mt-0.5 block text-[0.875rem] text-text-secondary">{c.detail}</span>}
              </button>
            </li>
          ))}
        </ul>
      </section>

      {open && <Viewer {...open} onMove={(index) => setOpen({ ...open, index })} onClose={() => setOpen(null)} />}
    </>
  );
}

function Viewer({ cards, index, onMove, onClose }: Open & { onMove: (index: number) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const card = cards[index];
  const step = (by: number) => onMove((index + by + cards.length) % cards.length);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const { overflow } = document.documentElement.style;
    dialog.current?.showModal();
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = overflow;
      opener?.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label="Picture viewer"
      onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') step(-1);
        if (e.key === 'ArrowRight') step(1);
      }}
      onTouchStart={(e) => { touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }}
      onTouchEnd={(e) => {
        if (!touch.current) return;
        const dx = e.changedTouches[0].clientX - touch.current.x;
        const dy = e.changedTouches[0].clientY - touch.current.y;
        touch.current = null;
        if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
      }}
      className="m-auto w-[min(72rem,calc(100vw-1.5rem))] max-w-none border-2 border-input bg-background p-3 text-foreground backdrop:bg-black/85 md:p-5"
    >
      <div className="relative h-[min(68dvh,calc(100dvh-11rem),60rem,calc((100vw-3rem)/1.15))]">
        <Image key={card.src} src={card.src} alt={card.title} fill sizes="(min-width: 1200px) 1120px, 100vw" className="object-contain" />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="min-w-0">
          <span className="block font-bold leading-tight">{card.title}</span>
          <span className="mt-0.5 block text-[0.875rem] text-text-secondary">{card.detail}</span>
          <span className="num mt-0.5 block text-[0.875rem] text-muted-foreground">{index + 1} of {cards.length}</span>
        </p>
        <div className="flex gap-2">
          {cards.length > 1 && (
            <>
              <button type="button" aria-label="Previous picture" onClick={() => step(-1)} className={iconButton}><ChevronLeft size={22} aria-hidden /></button>
              <button type="button" aria-label="Next picture" onClick={() => step(1)} className={iconButton}><ChevronRight size={22} aria-hidden /></button>
            </>
          )}
          <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} className={iconButton}><X size={22} aria-hidden /></button>
        </div>
      </div>
    </dialog>
  );
}
