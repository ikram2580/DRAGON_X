import { useEffect, useRef } from 'react';
import { SITE_BACKGROUND_URL } from '../utils/signalEngine';

interface Bubble {
  x: number;
  y: number;
  r: number;
  vy: number;
  amp: number;
  sp: number;
  ph: number;
  a: number;
}

interface Ping {
  x: number;
  y: number;
  r: number;
  life: number;
}

export function BackgroundLayer() {
  const bubbleCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = bubbleCanvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    let W = 0;
    let H = 0;
    let bubbles: Bubble[] = [];
    const pings: Ping[] = [];
    let nextPing = 24;
    let rafId = 0;
    const count = window.innerWidth < 600 ? 22 : 42;

    const makeBubble = (initial: boolean): Bubble => ({
      x: Math.random() * W,
      y: initial ? Math.random() * H : H + 20,
      r: Math.random() * 8 + 3,
      vy: Math.random() * 0.75 + 0.28,
      amp: Math.random() * 12 + 4,
      sp: Math.random() * 0.03 + 0.01,
      ph: Math.random() * 6.28,
      a: Math.random() * 0.35 + 0.22,
    });

    const resize = () => {
      W = cv.width = window.innerWidth;
      H = cv.height = window.innerHeight;
      bubbles = Array.from({ length: count }, () => makeBubble(true));
    };

    window.addEventListener('resize', resize);
    resize();

    let t = 0;
    const frame = () => {
      rafId = requestAnimationFrame(frame);
      if (document.hidden) return;
      t++;
      ctx.clearRect(0, 0, W, H);

      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        b.y -= b.vy;
        const x = b.x + Math.sin(t * b.sp + b.ph) * b.amp;
        if (b.y < -20) {
          bubbles[i] = makeBubble(false);
          continue;
        }
        const fade = Math.min(1, b.y / (H * 0.2));
        ctx.globalAlpha = b.a * fade;
        ctx.fillStyle = 'rgba(255, 118, 190, 0.12)';
        ctx.beginPath();
        ctx.arc(x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#ff74b8';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(x, b.y, b.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#fff0f8';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(x, b.y, b.r * 0.6, Math.PI * 1.1, Math.PI * 1.5);
        ctx.stroke();
      }

      if (--nextPing <= 0) {
        pings.push({ x: Math.random() * W, y: Math.random() * H, r: 2, life: 1 });
        nextPing = 42 + Math.random() * 70;
      }

      for (let i = pings.length - 1; i >= 0; i--) {
        const p = pings[i];
        p.r += 1.5;
        p.life -= 0.016;
        if (p.life <= 0) {
          pings.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = p.life * 0.65;
        ctx.strokeStyle = '#ffb8dc';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.globalAlpha = 1;
    };

    frame();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 75% 65% at 50% 45%, rgba(88, 22, 58, 0.45), rgba(14, 7, 13, 0.96) 72%, #09070a 100%)',
        }}
      />
      <iframe
        id="siteBackground"
        title="Website background"
        src={SITE_BACKGROUND_URL}
        referrerPolicy="no-referrer"
        allow="autoplay; clipboard-read; clipboard-write; fullscreen"
        loading="eager"
        className="fixed inset-0 w-screen h-[100dvh] border-0 z-[1] bg-transparent pointer-events-auto"
      />
      <div
        id="bgFx"
        aria-hidden="true"
        className="fixed inset-0 z-[2] pointer-events-none overflow-hidden"
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 85% 75% at 50% 45%, transparent 35%, rgba(9, 7, 10, 0.52) 100%)',
          }}
        />
        <div className="bg-hex-mask absolute inset-0 overflow-hidden">
          <i className="bg-hex-pattern block absolute left-0 right-0 -top-[98px] h-[calc(100%+98px)]" />
        </div>
        <div
          className="bg-radar-sweep absolute left-1/2 top-1/2 w-[105vmax] h-[105vmax] -ml-[52.5vmax] -mt-[52.5vmax] rounded-full"
        />
        <canvas ref={bubbleCanvasRef} className="absolute inset-0 w-full h-full" />
      </div>
    </>
  );
}
