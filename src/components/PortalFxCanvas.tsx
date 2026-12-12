import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import { SureShotValue } from '../utils/signalEngine';

export interface PortalFxHandle {
  triggerBurst: (
    x: number,
    y: number,
    count?: number,
    big?: boolean,
    accent?: SureShotValue
  ) => void;
  triggerDeepPortalReveal: (
    stageEl: HTMLElement | null,
    onComplete: () => void,
    accent?: SureShotValue
  ) => void;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  sprite: HTMLCanvasElement;
}

interface AmbSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  ph: number;
  sprite: HTMLCanvasElement;
}

interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  color: string;
}

function makeGlowSprite(c1: string, c2: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 36;
  const g = c.getContext('2d');
  if (!g) return c;
  const grad = g.createRadialGradient(18, 18, 1, 18, 18, 18);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.3, c1);
  grad.addColorStop(0.68, c2);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 36, 36);
  return c;
}

type SpritePalette = Record<SureShotValue, [HTMLCanvasElement, HTMLCanvasElement]>;

function getShockColor(accent: SureShotValue): string {
  if (accent === 'RED') return '#fb7185';
  if (accent === 'SMALL') return '#38bdf8';
  if (accent === 'BIG') return '#2dd4bf';
  return '#4ade80';
}

export const PortalFxCanvas = forwardRef<PortalFxHandle>((_, ref) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparksRef = useRef<Spark[]>([]);
  const shockwavesRef = useRef<Shockwave[]>([]);
  const spritesRef = useRef<HTMLCanvasElement[]>([]);
  const paletteRef = useRef<SpritePalette | null>(null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const greenA = makeGlowSprite('rgba(34, 197, 94, 0.96)', 'rgba(34, 197, 94, 0.28)');
    const greenB = makeGlowSprite('rgba(74, 222, 128, 0.96)', 'rgba(16, 185, 129, 0.26)');
    const redA = makeGlowSprite('rgba(244, 63, 94, 0.96)', 'rgba(244, 63, 94, 0.28)');
    const redB = makeGlowSprite('rgba(251, 113, 133, 0.96)', 'rgba(251, 113, 133, 0.26)');
    const smallA = makeGlowSprite('rgba(56, 189, 248, 0.96)', 'rgba(56, 189, 248, 0.28)');
    const smallB = makeGlowSprite('rgba(125, 211, 252, 0.96)', 'rgba(14, 165, 233, 0.26)');
    const bigA = makeGlowSprite('rgba(20, 184, 166, 0.96)', 'rgba(20, 184, 166, 0.28)');
    const bigB = makeGlowSprite('rgba(45, 212, 191, 0.96)', 'rgba(16, 185, 129, 0.26)');
    const platinum = makeGlowSprite('rgba(241, 245, 249, 0.92)', 'rgba(148, 163, 184, 0.22)');

    spritesRef.current = [bigA, smallA, platinum];
    paletteRef.current = {
      BIG: [bigA, bigB],
      SMALL: [smallA, smallB],
      GREEN: [greenA, greenB],
      RED: [redA, redB],
    };

    let W = 0;
    let H = 0;
    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    window.addEventListener('resize', resize);
    resize();

    const ambCount = W < 600 ? 14 : 22;
    const ambSparks: AmbSpark[] = Array.from({ length: ambCount }, (_, i) => ({
      x: Math.random() * W,
      y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.42,
      vy: (Math.random() - 0.5) * 0.42 - 0.12,
      size: Math.random() * 6 + 4,
      alpha: Math.random() * 0.25 + 0.08,
      ph: Math.random() * 6.28,
      sprite: spritesRef.current[i % spritesRef.current.length],
    }));

    const onPointerDown = (e: PointerEvent) => {
      const sprites = spritesRef.current;
      for (let i = 0; i < 6; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = Math.random() * 3.5 + 1.1;
        sparksRef.current.push({
          x: e.clientX,
          y: e.clientY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: Math.random() * 7 + 4,
          alpha: 0.78,
          decay: Math.random() * 0.03 + 0.024,
          sprite: sprites[i % sprites.length],
        });
      }
      shockwavesRef.current.push({
        x: e.clientX,
        y: e.clientY,
        r: 4,
        maxR: 38,
        alpha: 0.55,
        color: '#94a3b8',
      });
    };

    window.addEventListener('pointerdown', onPointerDown);

    let tick = 0;
    const loop = () => {
      rafId = requestAnimationFrame(loop);
      if (document.hidden) return;
      tick++;
      ctx.clearRect(0, 0, W, H);

      for (let i = 0; i < ambSparks.length; i++) {
        const m = ambSparks[i];
        m.x += m.vx;
        m.y += m.vy;
        if (m.y < -20) m.y = H + 20;
        if (m.y > H + 20) m.y = -20;
        if (m.x < -20) m.x = W + 20;
        if (m.x > W + 20) m.x = -20;
        ctx.globalAlpha = m.alpha * (0.65 + 0.35 * Math.sin(tick * 0.04 + m.ph));
        ctx.drawImage(m.sprite, m.x - m.size / 2, m.y - m.size / 2, m.size, m.size);
      }

      const sparks = sparksRef.current;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.95;
        s.vy *= 0.95;
        s.alpha -= s.decay;
        if (s.alpha <= 0.02) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = s.alpha;
        ctx.drawImage(s.sprite, s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
      }

      const shockwaves = shockwavesRef.current;
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const w = shockwaves[i];
        w.r += 3.1;
        w.alpha = 1 - w.r / w.maxR;
        if (w.alpha <= 0.02) {
          shockwaves.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = w.alpha;
        ctx.strokeStyle = w.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    loop();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', onPointerDown);
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const triggerBurst = (
    x: number,
    y: number,
    count = 18,
    big = false,
    accent: SureShotValue = 'BIG'
  ) => {
    const palette = paletteRef.current;
    const sprites = palette
      ? [...palette[accent], spritesRef.current[2]]
      : spritesRef.current;
    if (!sprites.length) return;

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = Math.random() * (big ? 5.2 : 3.8) + 1.3;
      sparksRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: Math.random() * (big ? 10 : 7) + 4,
        alpha: 0.95,
        decay: Math.random() * 0.026 + 0.019,
        sprite: sprites[i % sprites.length],
      });
    }
    const shockColor = getShockColor(accent);
    shockwavesRef.current.push({
      x,
      y,
      r: 4,
      maxR: big ? 76 : 48,
      alpha: 0.85,
      color: shockColor,
    });
    shockwavesRef.current.push({
      x,
      y,
      r: 3,
      maxR: big ? 104 : 64,
      alpha: 0.6,
      color: '#f8fafc',
    });
  };

  useImperativeHandle(ref, () => ({
    triggerBurst,
    triggerDeepPortalReveal(
      stageEl: HTMLElement | null,
      onComplete: () => void,
      accent: SureShotValue = 'BIG'
    ) {
      if (!stageEl) {
        onComplete();
        return;
      }
      const r = stageEl.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const emitterY = r.top - 72;
      const palette = paletteRef.current;
      const sprites = palette
        ? [...palette[accent], spritesRef.current[2]]
        : spritesRef.current;
      const shockColor = getShockColor(accent);

      // Focused light stream matching the signal's true color descending from top crest into stage center
      for (let wave = 0; wave < 4; wave++) {
        const id = window.setTimeout(() => {
          if (!sprites.length) return;
          for (let f = 0; f < 7; f++) {
            const offset = (Math.random() - 0.5) * 10;
            sparksRef.current.push({
              x: cx + offset,
              y: emitterY + Math.random() * 8,
              vx: -offset * 0.025,
              vy: 4.8 + Math.random() * 2.2,
              size: 7 + Math.random() * 5,
              alpha: 0.96,
              decay: 0.028,
              sprite: sprites[f % sprites.length],
            });
          }
        }, wave * 95);
        timersRef.current.push(id);
      }

      const strikeId = window.setTimeout(() => {
        shockwavesRef.current.push({
          x: cx,
          y: cy,
          r: 4,
          maxR: 60,
          alpha: 0.9,
          color: shockColor,
        });
      }, 360);
      timersRef.current.push(strikeId);

      const endId = window.setTimeout(() => {
        triggerBurst(cx, cy, 24, true, accent);
        onComplete();
      }, 520);
      timersRef.current.push(endId);
    },
  }));

  return (
    <canvas
      ref={canvasRef}
      id="fxCanvas"
      className="fixed inset-0 w-full h-full pointer-events-none z-[9997]"
    />
  );
});

PortalFxCanvas.displayName = 'PortalFxCanvas';
