'use client';

import React, { useEffect, useRef, useState } from 'react';

/**
 * A picture that breaks into pixels where the pointer or a finger crosses it,
 * then pulls itself back together. It assembles itself on load. The plain image
 * shows until the script is ready, and stays for people who ask for reduced motion.
 */
export function PixelSmash({ src, alt, width, height, className = '', hint }: { src: string; alt: string; width: number; height: number; className?: string; hint?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = box.current!;
    const cv = canvas.current!;
    const img = image.current!;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    let W = 0, H = 0, dpr = 1, size = 5, count = 0, frame = 0;
    let home = new Float32Array(0), off = new Float32Array(0), vel = new Float32Array(0);
    const buffer = document.createElement('canvas');
    const AWAY = -9999;
    const ptr = { x: AWAY, y: AWAY, vx: 0, vy: 0 };

    const build = (scatter: boolean) => {
      W = el.clientWidth; H = el.clientHeight;
      if (!W || !H) return;
      dpr = Math.min(2, devicePixelRatio || 1);
      for (const c of [cv, buffer]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      // Same crop as object-cover object-top.
      const scale = Math.max(cv.width / img.naturalWidth, cv.height / img.naturalHeight);
      const b = buffer.getContext('2d', { willReadFrequently: true })!;
      b.imageSmoothingQuality = 'high';
      b.drawImage(img, (cv.width - img.naturalWidth * scale) / 2, 0, img.naturalWidth * scale, img.naturalHeight * scale);
      const px = b.getImageData(0, 0, buffer.width, buffer.height).data;
      // At most about 5,000 pieces, so older phones keep up.
      size = Math.max(4, Math.ceil(Math.sqrt((W * H) / 5000)));
      const found: number[] = [];
      for (let y = 0; y < H; y += size) for (let x = 0; x < W; x += size) {
        let ink = false;
        for (let j = 0; j < 3 && !ink; j++) for (let i = 0; i < 3 && !ink; i++) {
          const X = Math.floor((x + (i + 0.5) * size / 3) * dpr), Y = Math.floor((y + (j + 0.5) * size / 3) * dpr);
          ink = X < buffer.width && Y < buffer.height && px[(Y * buffer.width + X) * 4 + 3] > 40;
        }
        if (ink) found.push(x, y);
      }
      home = Float32Array.from(found);
      count = home.length;
      off = new Float32Array(count);
      vel = new Float32Array(count);
      if (scatter) for (let i = 0; i < count; i += 2) {
        const a = Math.random() * Math.PI * 2, r = 0.3 + Math.random() * 0.7;
        off[i] = Math.cos(a) * r * W * 0.7;
        off[i + 1] = Math.sin(a) * r * H * 0.7;
      }
    };

    const tick = () => {
      frame = 0;
      const radius = Math.max(44, W * 0.15), r2 = radius * radius;
      const speed = Math.min(26, Math.hypot(ptr.vx, ptr.vy));
      let moving = false;
      for (let i = 0; i < count; i += 2) {
        const dx = home[i] + off[i] - ptr.x, dy = home[i + 1] + off[i + 1] - ptr.y, d2 = dx * dx + dy * dy;
        if (d2 < r2) {
          const d = Math.sqrt(d2) || 1, f = (1 - d / radius) * (2.6 + speed * 0.3);
          vel[i] += (dx / d) * f + ptr.vx * 0.03;
          vel[i + 1] += (dy / d) * f + ptr.vy * 0.03;
        }
        vel[i] = (vel[i] - off[i] * 0.045) * 0.86;
        vel[i + 1] = (vel[i + 1] - off[i + 1] * 0.045) * 0.86;
        off[i] += vel[i];
        off[i + 1] += vel[i + 1];
        if (Math.abs(vel[i]) + Math.abs(vel[i + 1]) > 0.03 || Math.abs(off[i]) + Math.abs(off[i + 1]) > 0.2) moving = true;
        else off[i] = off[i + 1] = vel[i] = vel[i + 1] = 0;
      }
      ptr.vx *= 0.8; ptr.vy *= 0.8;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (!moving) { ctx.drawImage(buffer, 0, 0); return; }
      const cell = Math.round(size * dpr);
      for (let i = 0; i < count; i += 2) {
        ctx.drawImage(buffer, home[i] * dpr, home[i + 1] * dpr, cell, cell, Math.round((home[i] + off[i]) * dpr), Math.round((home[i + 1] + off[i + 1]) * dpr), cell, cell);
      }
      wake();
    };
    const wake = () => { frame ||= requestAnimationFrame(tick); };

    const track = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (ptr.x !== AWAY) { ptr.vx = x - ptr.x; ptr.vy = y - ptr.y; }
      ptr.x = x; ptr.y = y;
      wake();
    };
    const leave = () => { ptr.x = ptr.y = AWAY; ptr.vx = ptr.vy = 0; wake(); };
    const lift = (e: PointerEvent) => { if (e.pointerType !== 'mouse') leave(); };
    const hit = (e: PointerEvent) => {
      track(e);
      const reach = W * 0.42;
      for (let i = 0; i < count; i += 2) {
        const dx = home[i] + off[i] - ptr.x, dy = home[i + 1] + off[i + 1] - ptr.y, d = Math.hypot(dx, dy) || 1;
        if (d < reach) {
          const f = (1 - d / reach) * 34 * (0.5 + Math.random());
          vel[i] += (dx / d) * f;
          vel[i + 1] += (dy / d) * f;
        }
      }
    };

    let ro: ResizeObserver | undefined;
    let gone = false;
    const start = () => {
      if (gone) return;
      build(true);
      setLive(true);
      wake();
      ro = new ResizeObserver(() => { if (el.clientWidth !== W || el.clientHeight !== H) { build(false); wake(); } });
      ro.observe(el);
      el.addEventListener('pointermove', track);
      el.addEventListener('pointerdown', hit);
      el.addEventListener('pointerleave', leave);
      el.addEventListener('pointerup', lift);
      el.addEventListener('pointercancel', lift);
    };
    img.decode().then(start, () => {});
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      ro?.disconnect();
      el.removeEventListener('pointermove', track);
      el.removeEventListener('pointerdown', hit);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('pointerup', lift);
      el.removeEventListener('pointercancel', lift);
    };
  }, [src]);

  return (
    <figure>
      <div ref={box} className={`relative touch-pan-y select-none overflow-hidden ${className}`}>
        <img ref={image} src={src} alt={alt} width={width} height={height} draggable={false} className={`size-full object-cover object-top ${live ? 'opacity-0' : ''}`} />
        <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
      </div>
      {hint && <figcaption className="mt-2 text-[0.9375rem] text-text-secondary motion-reduce:hidden">{hint}</figcaption>}
    </figure>
  );
}
