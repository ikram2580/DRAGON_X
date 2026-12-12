import { useEffect, useRef } from 'react';
import {
  SAFE_IFRAME_SANDBOX,
  SITE_BACKGROUND_URL,
  isSafeTrustedSiteUrl,
} from '../utils/signalEngine';

interface NodeDot {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  a: number;
  ph: number;
}

interface PulseRing {
  x: number;
  y: number;
  r: number;
  life: number;
}

export function BackgroundLayer() {
  const ambientCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = ambientCanvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    let W = 0;
    let H = 0;
    let nodes: NodeDot[] = [];
    const pulses: PulseRing[] = [];
    let nextPulse = 36;
    let rafId = 0;
    const count = window.innerWidth < 600 ? 18 : 34;

    const makeNode = (initial: boolean): NodeDot => ({
      x: Math.random() * W,
      y: initial ? Math.random() * H : H + 16,
      r: Math.random() * 1.8 + 0.8,
      vy: Math.random() * 0.45 + 0.16,
      vx: (Math.random() - 0.5) * 0.2,
      a: Math.random() * 0.28 + 0.12,
      ph: Math.random() * Math.PI * 2,
    });

    const resize = () => {
      W = cv.width = window.innerWidth;
      H = cv.height = window.innerHeight;
      nodes = Array.from({ length: count }, () => makeNode(true));
    };

    window.addEventListener('resize', resize);
    resize();

    let t = 0;
    const frame = () => {
      rafId = requestAnimationFrame(frame);
      if (document.hidden) return;
      t++;
      ctx.clearRect(0, 0, W, H);

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.y -= n.vy;
        n.x += n.vx;
        if (n.y < -16 || n.x < -16 || n.x > W + 16) {
          nodes[i] = makeNode(false);
          continue;
        }
        const fade = Math.min(1, n.y / (H * 0.18));
        const twinkle = 0.65 + 0.35 * Math.sin(t * 0.04 + n.ph);
        ctx.globalAlpha = n.a * fade * twinkle;
        ctx.fillStyle = i % 3 === 0 ? '#34d399' : '#cbd5e1';
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (--nextPulse <= 0) {
        pulses.push({ x: Math.random() * W, y: Math.random() * H, r: 2, life: 1 });
        nextPulse = 60 + Math.random() * 90;
      }

      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        p.r += 1.25;
        p.life -= 0.014;
        if (p.life <= 0) {
          pulses.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = p.life * 0.28;
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 1;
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
            'radial-gradient(ellipse 80% 70% at 50% 42%, rgba(16, 185, 129, 0.12), rgba(7, 10, 15, 0.96) 72%, #070a0f 100%)',
        }}
      />
      <iframe
        id="siteBackground"
        title="Website background"
        src={isSafeTrustedSiteUrl(SITE_BACKGROUND_URL) ? SITE_BACKGROUND_URL : 'about:blank'}
        sandbox={SAFE_IFRAME_SANDBOX}
        referrerPolicy="strict-origin-when-cross-origin"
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
              'radial-gradient(ellipse 90% 80% at 50% 45%, transparent 42%, rgba(7, 10, 15, 0.48) 100%)',
          }}
        />
        <div
          className="absolute inset-0 overflow-hidden opacity-45"
          style={{
            WebkitMaskImage:
              'radial-gradient(ellipse 85% 75% at 50% 48%, rgba(0, 0, 0, 0.7) 10%, transparent 80%)',
            maskImage:
              'radial-gradient(ellipse 85% 75% at 50% 48%, rgba(0, 0, 0, 0.7) 10%, transparent 80%)',
          }}
        >
          <div className="bg-precision-grid absolute left-0 right-0 -top-[48px] h-[calc(100%+48px)]" />
        </div>
        <canvas ref={ambientCanvasRef} className="absolute inset-0 w-full h-full" />
      </div>
    </>
  );
}
