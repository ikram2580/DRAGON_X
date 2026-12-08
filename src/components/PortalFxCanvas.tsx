import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';

export interface PortalFxHandle {
  triggerBurst: (x: number, y: number, count?: number, big?: boolean) => void;
  triggerDeepPortalReveal: (stageEl: HTMLElement | null, onComplete: () => void) => void;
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
  grad.addColorStop(0.28, c1);
  grad.addColorStop(0.65, c2);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 36, 36);
  return c;
}

export const PortalFxCanvas = forwardRef<PortalFxHandle>((_, ref) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparksRef = useRef<Spark[]>([]);
  const shockwavesRef = useRef<Shockwave[]>([]);
  const spritesRef = useRef<HTMLCanvasElement[]>([]);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    spritesRef.current = [
      makeGlowSprite('rgba(255, 92, 168, 0.96)', 'rgba(255, 92, 168, 0.36)'),
      makeGlowSprite('rgba(255, 184, 220, 0.96)', 'rgba(255, 150, 204, 0.36)'),
      makeGlowSprite('rgba(255, 240, 248, 0.96)', 'rgba(196, 36, 114, 0.32)'),
    ];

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

    const ambCount = W < 600 ? 30 : 50;
    const ambSparks: AmbSpark[] = Array.from({ length: ambCount }, (_, i) => ({
      x: Math.random() * W,
      y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.8,
      vy: (Math.random() - 0.5) * 0.8 - 0.22,
      size: Math.random() * 11 + 5,
      alpha: Math.random() * 0.55 + 0.2,
      ph: Math.random() * 6.28,
      sprite: spritesRef.current[i % spritesRef.current.length],
    }));

    const onPointerDown = (e: PointerEvent) => {
      const sprites = spritesRef.current;
      for (let i = 0; i < 16; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = Math.random() * 5.6 + 1.8;
        sparksRef.current.push({
          x: e.clientX,
          y: e.clientY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: Math.random() * 12 + 6,
          alpha: 1,
          decay: Math.random() * 0.028 + 0.018,
          sprite: sprites[i % sprites.length],
        });
      }
      shockwavesRef.current.push({
        x: e.clientX,
        y: e.clientY,
        r: 5,
        maxR: 68,
        alpha: 0.85,
        color: '#ff74b8',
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
        ctx.globalAlpha = m.alpha * (0.65 + 0.35 * Math.sin(tick * 0.05 + m.ph));
        ctx.drawImage(m.sprite, m.x - m.size / 2, m.y - m.size / 2, m.size, m.size);
      }

      const sparks = sparksRef.current;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.955;
        s.vy *= 0.955;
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
        w.r += 3.4;
        w.alpha = 1 - w.r / w.maxR;
        if (w.alpha <= 0.02) {
          shockwaves.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = w.alpha;
        ctx.strokeStyle = w.color;
        ctx.lineWidth = 2;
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

  const triggerBurst = (x: number, y: number, count = 24, big = false) => {
    const sprites = spritesRef.current;
    if (!sprites.length) return;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = Math.random() * (big ? 8.5 : 5.8) + 2;
      sparksRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: Math.random() * (big ? 16 : 12) + 6,
        alpha: 1,
        decay: Math.random() * 0.028 + 0.016,
        sprite: sprites[i % sprites.length],
      });
    }
    shockwavesRef.current.push({
      x,
      y,
      r: 5,
      maxR: big ? 125 : 70,
      alpha: 0.9,
      color: '#ff5ca8',
    });
    shockwavesRef.current.push({
      x,
      y,
      r: 4,
      maxR: big ? 158 : 92,
      alpha: 0.75,
      color: '#ffb8dc',
    });
    if (big) {
      shockwavesRef.current.push({
        x,
        y,
        r: 3,
        maxR: 185,
        alpha: 0.6,
        color: '#ffffff',
      });
    }
  };

  useImperativeHandle(ref, () => ({
    triggerBurst,
    triggerDeepPortalReveal(stageEl: HTMLElement | null, onComplete: () => void) {
      if (!stageEl) {
        onComplete();
        return;
      }
      const r = stageEl.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const sprites = spritesRef.current;

      for (let wave = 0; wave < 2; wave++) {
        const id = window.setTimeout(() => {
          for (let p = 0; p < 18; p++) {
            const ang = (p / 18) * Math.PI * 2 + wave * 0.4;
            const dist = 84 + Math.random() * 24;
            const sx = cx + Math.cos(ang) * dist;
            const sy = cy + Math.sin(ang) * dist;
            if (sprites.length) {
              sparksRef.current.push({
                x: sx,
                y: sy,
                vx: (cx - sx) * 0.065,
                vy: (cy - sy) * 0.065,
                size: 13,
                alpha: 0.95,
                decay: 0.022,
                sprite: sprites[p % sprites.length],
              });
            }
          }
        }, wave * 240);
        timersRef.current.push(id);
      }

      const endId = window.setTimeout(() => {
        triggerBurst(cx, cy, 44, true);
        onComplete();
      }, 660);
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
