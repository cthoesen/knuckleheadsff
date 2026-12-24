'use client';

import React, { useEffect, useRef, useState } from 'react';
import { LEAGUES } from '../../../lib/leagues';
import { Button } from '../ui/button';
import s from './LinemanScenes.module.css';

type Depth = 'scene' | 'mid' | 'near';

/** One full-frame layer. Phones get the 1280px file; the WebP is for older browsers. */
function Plane({ name, depth, alt = '', load = true, eager = false }: { name: string; depth: Depth; alt?: string; load?: boolean; eager?: boolean }) {
  const src = `/images/brand/parallax/${name}-`;
  return (
    <picture>
      {load && <source type="image/avif" media="(max-width: 767px)" srcSet={`${src}1280.avif`} />}
      {load && <source type="image/avif" srcSet={`${src}1920.avif`} />}
      <img src={load ? `${src}1280.webp` : undefined} alt={alt} data-depth={depth} draggable={false} fetchPriority={eager ? 'high' : 'auto'} className={s.plane} />
    </picture>
  );
}

// Scroll progress, 0 to 1: when each scene arrives and how long it rests.
const TIMELINE = [
  { rest: [0, 0.24] },
  { enter: [0.24, 0.42], rest: [0.42, 0.6] },
  { enter: [0.6, 0.78], rest: [0.78, 1] },
];
// The frame edge each cutout runs off. Layers only drift outward past that edge,
// so the place where the art was cut never shows.
const ANCHORS = [{ mid: 1, near: 1 }, { mid: 1, near: -1 }, { mid: 1, near: -1 }]; // 1 bottom, -1 top
const DRIFT = { scene: 1.2, mid: 4, near: 9 };
const LAG = { mid: 18, near: 40 };
const POINTER = { scene: 0.25, mid: -0.6, near: -1.2 };

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const span = (p: number, [a, b]: number[]) => clamp((p - a) / (b - a));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function draw(scenes: HTMLElement[], p: number, pointer: { x: number; y: number }, still: boolean) {
  scenes.forEach((el, i) => {
    const { enter, rest } = TIMELINE[i];
    const next = TIMELINE[i + 1]?.enter;
    const mid = (r: number[]) => (r[0] + r[1]) / 2;
    const active = still
      ? (!enter || p >= mid(enter)) && (!next || p < mid(next))
      : (!enter || p > enter[0]) && (!next || p < next[1]);
    el.dataset.active = String(active);
    if (!active || still) return;

    const inT = enter ? ease(span(p, enter)) : 1;
    const outT = next ? ease(span(p, next)) : 0;
    const restT = span(p, rest);
    el.style.transform = `translate3d(0, ${((1 - inT) * 100 - outT * 35).toFixed(3)}%, 0)`;
    const mask = inT < 1 ? `linear-gradient(to bottom, transparent, #000 ${(10 * (1 - inT)).toFixed(1)}%)` : 'none';
    el.style.maskImage = mask;
    el.style.webkitMaskImage = mask;

    const drift = restT + outT * 0.6;
    el.querySelectorAll<HTMLElement>('[data-depth]').forEach((layer) => {
      const depth = layer.dataset.depth as Depth | 'title' | 'copy';
      if (depth === 'title' || depth === 'copy') {
        const t = clamp(restT * (depth === 'title' ? 1.6 : 2));
        if (depth === 'title') layer.style.transform = `translate3d(0, ${(-t * 18).toFixed(2)}%, 0)`;
        layer.style.opacity = (1 - t).toFixed(3);
        layer.style.visibility = t === 1 ? 'hidden' : '';
        return;
      }
      let x = pointer.x * POINTER[depth];
      let y = pointer.y * POINTER[depth] * 0.5;
      // The cover field sits a little low, so its lights clear the headline.
      if (depth === 'scene') y += (i === 0 ? 4 : 0) - drift * DRIFT.scene;
      else {
        const edge = ANCHORS[i][depth];
        y += edge * drift * DRIFT[depth];
        if (edge === 1) y += (1 - inT) * LAG[depth];
        // The lineman's resting spot: toward the center on tall screens.
        if (i === 0 && depth === 'mid') {
          const tall = innerWidth < innerHeight;
          x += tall ? -13 : 5;
          y += tall ? 15 : 9;
        }
      }
      layer.style.transform = `translate3d(${x.toFixed(3)}%, ${y.toFixed(3)}%, 0)`;
    });
  });
}

/**
 * The homepage opening: three illustrated scenes that move in depth as you
 * scroll. People who ask for reduced motion get the same scenes, standing still.
 */
export function LinemanScenes() {
  const root = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [loadRest, setLoadRest] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const el = root.current!;
    const scenes = Array.from(el.querySelectorAll<HTMLElement>('[data-scene]'));
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(pointer: fine)').matches;
    const pointer = { x: 0, y: 0 };
    const aim = { x: 0, y: 0 };
    let current = -1;
    let frame = 0;

    const tick = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      const target = clamp(-box.top / (box.height - innerHeight));
      const still = motion.matches;
      if (current < 0 || still) current = target;
      current += (target - current) * 0.16;
      pointer.x += (aim.x - pointer.x) * 0.12;
      pointer.y += (aim.y - pointer.y) * 0.12;
      if (Math.abs(target - current) < 0.0004) current = target;
      draw(scenes, current, pointer, still);
      // The corner links wait until the big title is gone.
      setScrolled(current > (still ? 0.33 : 0.13));
      if (current !== target || Math.abs(aim.x - pointer.x) + Math.abs(aim.y - pointer.y) > 0.004) wake();
    };
    const wake = () => { frame ||= requestAnimationFrame(tick); };
    const onScroll = () => { setLoadRest(true); wake(); };
    const onPointer = (e: PointerEvent) => {
      if (motion.matches || el.getBoundingClientRect().bottom < 0) return;
      aim.x = (e.clientX / innerWidth) * 2 - 1;
      aim.y = (e.clientY / innerHeight) * 2 - 1;
      wake();
    };
    // The later scenes load once the cover is in, or on the first scroll.
    const later = () => setLoadRest(true);
    if (document.readyState === 'complete') later();
    else addEventListener('load', later, { once: true });

    const reset = () => {
      scenes.forEach((sc) => [sc, ...Array.from(sc.querySelectorAll<HTMLElement>('[data-depth]'))].forEach((n) => n.removeAttribute('style')));
      wake();
    };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', wake);
    motion.addEventListener('change', reset);
    if (fine) addEventListener('pointermove', onPointer, { passive: true });
    wake();
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('load', later);
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', wake);
      removeEventListener('pointermove', onPointer);
      motion.removeEventListener('change', reset);
    };
  }, []);

  const openLeagues = () => dialog.current?.showModal();

  return (
    <section ref={root} aria-label="Welcome" className={`${s.track} dark lineman-scenes`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-newsprint focus:px-4 focus:py-2 focus:text-press-ink">
        Skip to content
      </a>
      <div className={s.stage}>
        <div className={s.scene} data-scene data-active="true">
          <div className={s.frame}>
            <div className={s.field}><Plane name="s1-scene" depth="scene" eager /></div>
            <h1 className={s.title} data-depth="title">Knuckleheads<span className="sr-only"> Fantasy Football</span></h1>
            <div className={s.lineman}>
              <Plane name="s1-mid" depth="mid" eager alt="A skull-faced lineman in a red leather helmet, crouched in the mud in a three-point stance" />
            </div>
            <Plane name="s1-near" depth="near" />
          </div>
          <div className={`${s.copy} ${s.cover}`} data-depth="copy">
            <p className="heading-3">
              <span className="block">Dynasties are Built.</span>
              <span className="block text-wheat">Keepers are Crowned.</span>
            </p>
            <p className={`${s.extra} mt-3 text-lg`}>Built by the commissioner. Feared by the leagues.</p>
            <Button type="button" onClick={openLeagues} className="mt-5 h-12 px-7 text-base">Open your league</Button>
          </div>
        </div>

        <div className={s.scene} data-scene data-active="false">
          <div className={s.frame}>
            <Plane name="s2-scene" depth="scene" load={loadRest} />
            <Plane name="s2-mid" depth="mid" load={loadRest} />
            <Plane name="s2-near" depth="near" load={loadRest} />
          </div>
          <div className={`${s.copy} ${s.leagues}`}>
            <h2 className="heading-1">Four leagues, one crew</h2>
            <ul className="mt-5">
              {LEAGUES.map((l) => (
                <li key={l.code} className="border-t border-border">
                  <a href={`/${l.code}`} className="group flex min-h-14 items-center gap-4 py-2">
                    <img src={`/images/brand/crests/${l.code}-logo.svg`} alt="" width={48} height={48} className="size-12 shrink-0" />
                    <span>
                      <span className="block font-bold group-hover:text-wheat md:text-lg">{l.name}</span>
                      <span className={`${s.extra} block text-[0.9375rem] text-text-secondary`}>{l.tagline}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className={s.scene} data-scene data-active="false">
          <div className={s.frame}>
            <Plane name="s3-scene" depth="scene" load={loadRest} />
            <Plane name="s3-mid" depth="mid" load={loadRest} />
            <Plane name="s3-near" depth="near" load={loadRest} />
          </div>
          <div className={`${s.copy} ${s.tools}`}>
            <h2 className="heading-1">Every number your league argues about</h2>
            <p className={`${s.extra} mt-4 text-lg text-text-secondary`}>
              Standings, rosters, keeper costs, tag prices and next year&apos;s draft order, pulled straight from MFL.
            </p>
            <Button asChild className="mt-5 h-12 px-7 text-base"><a href="#tools">Go to the tools</a></Button>
          </div>
        </div>

        <div className={s.corner} data-show={scrolled} inert={!scrolled}>
          <a href="#" className="heading-5 inline-flex h-11 items-center font-bold">Knuckleheads</a>
          <Button type="button" onClick={openLeagues} className="h-11 px-5">Your league</Button>
        </div>
      </div>

      <dialog ref={dialog} aria-labelledby="pick-league" className={s.dialog} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className="p-6">
          <h2 id="pick-league" className="heading-3">Pick your league</h2>
          <ul className="mt-4">
            {LEAGUES.map((l) => (
              <li key={l.code} className="border-t border-border">
                <a href={`/${l.code}`} className="flex min-h-14 items-center gap-4 py-1.5 font-bold hover:text-wheat">
                  <img src={`/images/brand/crests/${l.code}-logo.svg`} alt="" width={40} height={40} className="size-10 shrink-0" />
                  {l.name}
                </a>
              </li>
            ))}
          </ul>
          <form method="dialog"><Button type="submit" variant="outline" className="mt-4 h-11 px-6">Close</Button></form>
        </div>
      </dialog>
    </section>
  );
}
