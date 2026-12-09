import { useEffect, useRef } from 'react';

interface LivingDragonOverlayProps {
  src: string;
  triggerFireSignal?: number;
  isActiveCharge?: boolean;
}

interface SmokeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  grow: number;
  alpha: number;
  life: number;
  maxLife: number;
  rot: number;
  vRot: number;
  tint: number;
}

interface FireParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  endSize: number;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'core' | 'flame' | 'ember' | 'aura';
}

// Anatomical mane, horn, dorsal spine, and tail hair anchor points (normalized 0..1 on 800x970 dragon)
const MANE_SPINE_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  [0.77, 0.08],
  [0.88, 0.13],
  [0.93, 0.24],
  [0.92, 0.39],
  [0.95, 0.56],
  [0.91, 0.72],
  [0.83, 0.88],
  [0.54, 0.94],
  [0.21, 0.94],
  [0.07, 0.80],
  [0.05, 0.55],
  [0.07, 0.30],
  [0.14, 0.12],
  [0.39, 0.06],
];

// Pixel-measured anatomical coordinates on rose_dragon.png (800x970)
const EYE_ANCHOR = { x: 0.6931, y: 0.167 };
const NOSTRIL_LEFT = { x: 0.598, y: 0.200 };
const NOSTRIL_RIGHT = { x: 0.616, y: 0.206 };
const MOUTH_ANCHOR = { x: 0.654, y: 0.222 };

function makeSmokeSprite(innerColor: string, midColor: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (!g) return c;
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.45, midColor);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

function makeFireSprite(stops: Array<[number, string]>): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (!g) return c;
  const grad = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

export function LivingDragonOverlay({
  src,
  triggerFireSignal = 0,
  isActiveCharge = false,
}: LivingDragonOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const breathTimerRef = useRef<number>(0);
  const forgeTimerRef = useRef<number>(0);
  const hairGustTimerRef = useRef<number>(0);
  const tailSweepTimerRef = useRef<number>(0);
  const activeChargeRef = useRef<boolean>(isActiveCharge);

  useEffect(() => {
    activeChargeRef.current = isActiveCharge;
    if (isActiveCharge) {
      breathTimerRef.current = Math.max(breathTimerRef.current, 0.95);
      forgeTimerRef.current = Math.max(forgeTimerRef.current, 0.95);
      hairGustTimerRef.current = Math.max(hairGustTimerRef.current, 1.1);
    }
  }, [isActiveCharge]);

  useEffect(() => {
    if (triggerFireSignal > 0) {
      breathTimerRef.current = 1.15;
      forgeTimerRef.current = 1.25;
      hairGustTimerRef.current = Math.max(hairGustTimerRef.current, 1.15);
    }
  }, [triggerFireSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    let rafId = 0;

    const img = new Image();
    img.src = src;

    const smokeSprites = [
      makeSmokeSprite('rgba(248, 224, 236, 0.45)', 'rgba(182, 138, 162, 0.18)'),
      makeSmokeSprite('rgba(255, 198, 224, 0.38)', 'rgba(140, 92, 120, 0.14)'),
    ];
    const fireCoreSprite = makeFireSprite([
      [0, 'rgba(255, 255, 248, 1)'],
      [0.25, 'rgba(255, 232, 168, 0.95)'],
      [0.6, 'rgba(255, 118, 178, 0.5)'],
      [1, 'rgba(255, 48, 112, 0)'],
    ]);
    const firePlumeSprite = makeFireSprite([
      [0, 'rgba(255, 214, 138, 0.96)'],
      [0.32, 'rgba(255, 108, 68, 0.82)'],
      [0.65, 'rgba(244, 42, 126, 0.38)'],
      [1, 'rgba(120, 12, 54, 0)'],
    ]);
    const emberSprite = makeFireSprite([
      [0, 'rgba(255, 250, 220, 1)'],
      [0.4, 'rgba(255, 152, 92, 0.88)'],
      [1, 'rgba(255, 64, 132, 0)'],
    ]);
    const eyeGlowSprite = makeFireSprite([
      [0, 'rgba(255, 255, 252, 1)'],
      [0.24, 'rgba(255, 206, 136, 0.88)'],
      [0.58, 'rgba(255, 72, 158, 0.38)'],
      [1, 'rgba(255, 72, 158, 0)'],
    ]);
    const maneSparkSprite = makeFireSprite([
      [0, 'rgba(255, 248, 252, 0.98)'],
      [0.32, 'rgba(255, 174, 218, 0.78)'],
      [0.7, 'rgba(255, 92, 168, 0.25)'],
      [1, 'rgba(255, 92, 168, 0)'],
    ]);

    const smokes: SmokeParticle[] = [];
    const fires: FireParticle[] = [];

    const PAD_X = 0.22;
    const PAD_Y = 0.2;
    let cssW = 390;
    let cssH = 460;
    let dpr = 1;

    const resize = () => {
      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;
      if (w > 10 && h > 10) {
        cssW = w;
        cssH = h;
      }
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);
    window.addEventListener('resize', resize);

    // Tail plume separation polygon (normalized 0..1) and natural spiral hinge pivot
    const TAIL_PIVOT = { x: 0.752, y: 0.868 };
    const TAIL_POLY: ReadonlyArray<readonly [number, number]> = [
      [0.752, 0.868],
      [0.788, 0.824],
      [0.856, 0.786],
      [0.908, 0.730],
      [0.998, 0.730],
      [0.998, 0.998],
      [0.735, 0.998],
      [0.735, 0.902],
    ];

    let cachedIw = 0;
    let cachedIh = 0;
    let staticBodyCanvas: HTMLCanvasElement | null = null;
    let tailSpriteCanvas: HTMLCanvasElement | null = null;

    const buildTailSprites = () => {
      if (!img.complete || img.naturalWidth <= 0) return;
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      if (cachedIw === iw && cachedIh === ih && staticBodyCanvas && tailSpriteCanvas) return;
      cachedIw = iw;
      cachedIh = ih;

      const px = iw * TAIL_PIVOT.x;
      const py = ih * TAIL_PIVOT.y;
      const jointRadius = iw * 0.042;

      // Mask representing the full unbroken tail plume with a soft feathered joint at the hinge
      const maskCanvas = document.createElement('canvas');
      maskCanvas.width = iw;
      maskCanvas.height = ih;
      const mg = maskCanvas.getContext('2d');
      if (!mg) return;

      mg.beginPath();
      TAIL_POLY.forEach(([nx, ny], idx) => {
        if (idx === 0) mg.moveTo(nx * iw, ny * ih);
        else mg.lineTo(nx * iw, ny * ih);
      });
      mg.closePath();
      mg.fillStyle = '#fff';
      mg.fill();

      // Soften only the hinge boundary so rotating the tail never leaves a sharp line or gap
      mg.save();
      mg.globalCompositeOperation = 'destination-out';
      const jointFade = mg.createRadialGradient(px, py, 0, px, py, jointRadius);
      jointFade.addColorStop(0, 'rgba(0,0,0,0.95)');
      jointFade.addColorStop(0.65, 'rgba(0,0,0,0.35)');
      jointFade.addColorStop(1, 'rgba(0,0,0,0)');
      mg.fillStyle = jointFade;
      mg.beginPath();
      mg.arc(px, py, jointRadius, 0, Math.PI * 2);
      mg.fill();
      mg.restore();

      // 1) Static body with the tail plume cleanly separated
      const bodyC = document.createElement('canvas');
      bodyC.width = iw;
      bodyC.height = ih;
      const bg = bodyC.getContext('2d');
      if (!bg) return;
      bg.drawImage(img, 0, 0);
      bg.globalCompositeOperation = 'destination-out';
      bg.drawImage(maskCanvas, 0, 0);

      // 2) Full unbroken tail plume sprite
      const tailC = document.createElement('canvas');
      tailC.width = iw;
      tailC.height = ih;
      const tg = tailC.getContext('2d');
      if (!tg) return;
      tg.drawImage(img, 0, 0);
      tg.globalCompositeOperation = 'destination-in';
      tg.drawImage(maskCanvas, 0, 0);

      staticBodyCanvas = bodyC;
      tailSpriteCanvas = tailC;
    };

    const TAIL_CYCLE_SEC = 3.8;
    let lastTs = performance.now();
    let elapsed = 0;
    let nextSmokeCooldown = 0.55;
    let nextFireCooldown = 3.2;
    let nextHairGustCooldown = 2.8;
    let nextTailSweepCooldown = 4.2; // Initial sweep shortly after load, then 2-3 times per minute
    let nextManeCooldown = 0.32;
    let nextEyeSparkCooldown = 0.14;
    let nextTailSparkCooldown = 0.08;

    const spawnSmokePuff = (x: number, y: number, intensity = 1) => {
      const ang = -Math.PI * 0.68 + (Math.random() - 0.5) * 0.6;
      const spd = (14 + Math.random() * 17) * intensity;
      smokes.push({
        x,
        y,
        vx: Math.cos(ang) * spd - 4,
        vy: Math.sin(ang) * spd - 7,
        size: 5 + Math.random() * 5,
        grow: 15 + Math.random() * 12,
        alpha: 0.44 + Math.random() * 0.25,
        life: 0,
        maxLife: 1.25 + Math.random() * 0.75,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 1.3,
        tint: Math.random() > 0.45 ? 0 : 1,
      });
    };

    const spawnFireJet = (
      mouthX: number,
      mouthY: number,
      targetAngle: number,
      dragonW: number,
      isForge: boolean
    ) => {
      const scale = dragonW / 270;
      const count = isForge ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const spread = (Math.random() - 0.5) * (isForge ? 0.26 : 0.32);
        const ang = targetAngle + spread;
        const spd = (isForge ? 138 + Math.random() * 82 : 95 + Math.random() * 75) * scale;
        fires.push({
          x: mouthX + (Math.random() - 0.5) * 3,
          y: mouthY + (Math.random() - 0.5) * 3,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: (8 + Math.random() * 6.5) * scale,
          endSize: (isForge ? 24 : 20) * scale,
          alpha: 0.9,
          life: 0,
          maxLife: isForge ? 0.42 + Math.random() * 0.18 : 0.34 + Math.random() * 0.2,
          kind: i === 0 ? 'core' : 'flame',
        });
      }

      if (Math.random() < 0.8) {
        const ang = targetAngle + (Math.random() - 0.5) * 0.52;
        const spd = (120 + Math.random() * 90) * scale;
        fires.push({
          x: mouthX,
          y: mouthY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: (2.6 + Math.random() * 2.2) * scale,
          endSize: 1.1 * scale,
          alpha: 0.95,
          life: 0,
          maxLife: 0.46 + Math.random() * 0.28,
          kind: 'ember',
        });
      }
    };

    const spawnBoxForgeSwirl = (boxX: number, boxY: number, dragonW: number) => {
      const scale = dragonW / 270;
      for (let i = 0; i < 3; i++) {
        const ang = Math.random() * Math.PI * 2;
        const radius = (6 + Math.random() * 14) * scale;
        const tangent = ang + Math.PI * 0.5;
        const spd = (24 + Math.random() * 34) * scale;
        fires.push({
          x: boxX + Math.cos(ang) * radius,
          y: boxY + Math.sin(ang) * radius,
          vx: Math.cos(tangent) * spd,
          vy: Math.sin(tangent) * spd - 8 * scale,
          size: (9 + Math.random() * 8) * scale,
          endSize: (22 + Math.random() * 10) * scale,
          alpha: 0.72,
          life: 0,
          maxLife: 0.36 + Math.random() * 0.22,
          kind: i === 0 ? 'core' : 'flame',
        });
      }
    };

    const renderFrame = (now: number) => {
      if (cancelled) return;
      rafId = requestAnimationFrame(renderFrame);

      const rawDt = (now - lastTs) / 1000;
      lastTs = now;
      if (document.hidden) return;
      const dt = Math.min(rawDt, 0.05);
      elapsed += dt;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      const dragonW = cssW / (1 + PAD_X * 2);
      const dragonH = cssH / (1 + PAD_Y * 2);
      const originX = (cssW - dragonW) / 2;
      const originY = (cssH - dragonH) / 2;
      const scaleRef = dragonW / 270;

      // Occasional gentle flutter ONLY for the outer mane hairs / spines
      nextHairGustCooldown -= dt;
      if (nextHairGustCooldown <= 0) {
        hairGustTimerRef.current = 1.4;
        nextHairGustCooldown = 3.2 + Math.random() * 2.6;
      }
      let hairGust = 0;
      if (hairGustTimerRef.current > 0) {
        const progress = 1 - hairGustTimerRef.current / 1.4;
        hairGust = Math.sin(progress * Math.PI);
        hairGustTimerRef.current = Math.max(0, hairGustTimerRef.current - dt);
      }

      // Periodic dragon tail whip (2-3 times per minute) — moves the whole tail plume unbroken
      nextTailSweepCooldown -= dt;
      if (nextTailSweepCooldown <= 0) {
        tailSweepTimerRef.current = TAIL_CYCLE_SEC;
        nextTailSweepCooldown = 19 + Math.random() * 8;
      }
      let tailEnv = 0;
      let tailProgress = 0;
      if (tailSweepTimerRef.current > 0) {
        tailProgress = 1 - tailSweepTimerRef.current / TAIL_CYCLE_SEC;
        tailEnv = Math.pow(Math.sin(tailProgress * Math.PI), 0.9);
        tailSweepTimerRef.current = Math.max(0, tailSweepTimerRef.current - dt);
      }

      nextFireCooldown -= dt;
      if (nextFireCooldown <= 0) {
        breathTimerRef.current = 0.95;
        nextFireCooldown = 5.0 + Math.random() * 2.8;
      }
      if (activeChargeRef.current && breathTimerRef.current < 0.3) {
        breathTimerRef.current = 0.4;
      }

      const isBreathingFire = breathTimerRef.current > 0;
      if (breathTimerRef.current > 0) {
        breathTimerRef.current = Math.max(0, breathTimerRef.current - dt);
      }
      const isForgingBox = forgeTimerRef.current > 0 || activeChargeRef.current;
      if (forgeTimerRef.current > 0) {
        forgeTimerRef.current = Math.max(0, forgeTimerRef.current - dt);
      }

      const fireIntensity = isBreathingFire
        ? Math.sin(Math.min(1, breathTimerRef.current / 1.05) * Math.PI)
        : 0;

      // Render dragon: body/head/frame stay 100% STILL; outer mane tips flutter; whole tail plume wags 2-3x/min
      if (img.complete && img.naturalWidth > 0) {
        buildTailSprites();
        const iw = img.naturalWidth;
        const ih = img.naturalHeight;

        const L = 0.085;
        const R = 0.895;
        const T = 0.075;
        const B = 0.882;
        const TAIL_ZONE_X = 0.725;
        const TAIL_ZONE_TOP = 0.725;

        const baseSource: CanvasImageSource =
          tailEnv > 0.005 && staticBodyCanvas ? staticBodyCanvas : img;

        // 1. Stationary dragon core + lower-right hinge (kept untouched & seamless)
        ctx.drawImage(
          baseSource,
          iw * L,
          ih * T,
          iw * (R - L),
          ih * (B - T),
          originX + dragonW * L,
          originY + dragonH * T,
          dragonW * (R - L),
          dragonH * (B - T)
        );

        // Keep right-body interior (x: R..1, y: TAIL_ZONE_TOP..B) clean when tail isn't active,
        // and draw staticBodyCanvas there when tail IS whipping so the upper tail never doubles
        ctx.drawImage(
          baseSource,
          iw * R,
          ih * TAIL_ZONE_TOP,
          iw * (1 - R),
          ih * (B - TAIL_ZONE_TOP),
          originX + dragonW * R,
          originY + dragonH * TAIL_ZONE_TOP,
          dragonW * (1 - R),
          dragonH * (B - TAIL_ZONE_TOP)
        );
        ctx.drawImage(
          baseSource,
          iw * TAIL_ZONE_X,
          ih * B,
          iw * (1 - TAIL_ZONE_X),
          ih * (1 - B),
          originX + dragonW * TAIL_ZONE_X,
          originY + dragonH * B,
          dragonW * (1 - TAIL_ZONE_X),
          dragonH * (1 - B)
        );

        const swayAmp = (0.35 + hairGust * 1.9 + fireIntensity * 0.8) * scaleRef;
        const HAIR_STEPS = 5;

        // 2. Top mane, antlers & dorsal spine tips (root anchored at y = T)
        for (let s = 0; s < HAIR_STEPS; s++) {
          const t0 = s / HAIR_STEPS;
          const t1 = (s + 1) / HAIR_STEPS;
          const y0 = T * (1 - t1);
          const y1 = T * (1 - t0);
          const tipWeight = Math.pow(t0, 1.35);
          const dx = Math.sin(elapsed * 5.2 + t1 * 2.4) * swayAmp * tipWeight;
          const dy = Math.cos(elapsed * 4.4 + t1 * 1.8) * swayAmp * 0.45 * tipWeight;
          ctx.drawImage(
            baseSource,
            0,
            ih * y0,
            iw,
            ih * (y1 - y0) + 0.5,
            originX + dx,
            originY + dragonH * y0 + dy,
            dragonW,
            dragonH * (y1 - y0) + 0.6
          );
        }

        // 3. Bottom-left outer coil hair tips ONLY (strictly left of TAIL_ZONE_X so tail is never sliced)
        for (let s = 0; s < HAIR_STEPS; s++) {
          const t0 = s / HAIR_STEPS;
          const t1 = (s + 1) / HAIR_STEPS;
          const y0 = B + (1 - B) * t0;
          const y1 = B + (1 - B) * t1;
          const tipWeight = Math.pow(t0, 1.45);
          const dx = Math.sin(elapsed * 4.6 + t1 * 2.3 + 1.2) * swayAmp * 0.7 * tipWeight;
          const dy = Math.sin(elapsed * 4.0 + t1 * 1.6) * swayAmp * 0.35 * tipWeight;
          ctx.drawImage(
            baseSource,
            0,
            ih * y0,
            iw * TAIL_ZONE_X + 0.6,
            ih * (y1 - y0) + 0.5,
            originX + dx,
            originY + dragonH * y0 + dy,
            dragonW * TAIL_ZONE_X + 0.6,
            dragonH * (y1 - y0) + 0.6
          );
        }

        // 4. Left outer spine fins (root anchored at x = L)
        for (let s = 0; s < HAIR_STEPS; s++) {
          const t0 = s / HAIR_STEPS;
          const t1 = (s + 1) / HAIR_STEPS;
          const x0 = L * (1 - t1);
          const x1 = L * (1 - t0);
          const tipWeight = Math.pow(t0, 1.35);
          const dx = Math.sin(elapsed * 4.6 + t1 * 2.2 + 0.8) * swayAmp * 0.65 * tipWeight;
          const dy = Math.cos(elapsed * 5.0 + t1 * 2.5) * swayAmp * tipWeight;
          ctx.drawImage(
            baseSource,
            iw * x0,
            ih * T,
            iw * (x1 - x0) + 0.5,
            ih * (B - T),
            originX + dragonW * x0 + dx,
            originY + dragonH * T + dy,
            dragonW * (x1 - x0) + 0.6,
            dragonH * (B - T)
          );
        }

        // 5. Right outer mane hair strictly ABOVE tail zone (y: T .. TAIL_ZONE_TOP)
        for (let s = 0; s < HAIR_STEPS; s++) {
          const t0 = s / HAIR_STEPS;
          const t1 = (s + 1) / HAIR_STEPS;
          const x0 = R + (1 - R) * t0;
          const x1 = R + (1 - R) * t1;
          const tipWeight = Math.pow(t0, 1.35);
          const dx = Math.sin(elapsed * 5.4 + t1 * 2.4 + 2.1) * swayAmp * 0.7 * tipWeight;
          const dy = Math.cos(elapsed * 4.9 + t1 * 2.1 + 0.5) * swayAmp * tipWeight;
          ctx.drawImage(
            baseSource,
            iw * x0,
            ih * T,
            iw * (x1 - x0) + 0.5,
            ih * (TAIL_ZONE_TOP - T),
            originX + dragonW * x0 + dx,
            originY + dragonH * T + dy,
            dragonW * (x1 - x0) + 0.6,
            dragonH * (TAIL_ZONE_TOP - T)
          );
        }

        // 6. Whole unbroken tail plume whipping naturally around the spiral hinge joint
        if (tailEnv > 0.005 && tailSpriteCanvas) {
          const pivotX = originX + dragonW * TAIL_PIVOT.x;
          const pivotY = originY + dragonH * TAIL_PIVOT.y;
          const whipAngle =
            tailEnv * (Math.sin(tailProgress * Math.PI * 3.0) * 0.21 - 0.04);
          const tailScale = 1 + tailEnv * 0.045;

          ctx.save();
          ctx.translate(pivotX, pivotY);
          ctx.rotate(whipAngle);
          ctx.scale(tailScale, tailScale);
          ctx.drawImage(
            tailSpriteCanvas,
            -dragonW * TAIL_PIVOT.x,
            -dragonH * TAIL_PIVOT.y,
            dragonW,
            dragonH
          );
          ctx.restore();

          // Compute live tip coordinates for shimmering tail-whip sparks
          const relTipX = dragonW * (0.92 - TAIL_PIVOT.x) * tailScale;
          const relTipY = dragonH * (0.86 - TAIL_PIVOT.y) * tailScale;
          const tipX = pivotX + relTipX * Math.cos(whipAngle) - relTipY * Math.sin(whipAngle);
          const tipY = pivotY + relTipX * Math.sin(whipAngle) + relTipY * Math.cos(whipAngle);

          if (tailEnv > 0.16) {
            nextTailSparkCooldown -= dt;
            if (nextTailSparkCooldown <= 0) {
              fires.push({
                x: tipX + (Math.random() - 0.5) * 8 * scaleRef,
                y: tipY + (Math.random() - 0.5) * 8 * scaleRef,
                vx: (8 + Math.random() * 14) * scaleRef,
                vy: (-8 - Math.random() * 14) * scaleRef,
                size: (5 + Math.random() * 4.5) * scaleRef,
                endSize: 1.3 * scaleRef,
                alpha: 0.78 * tailEnv,
                life: 0,
                maxLife: 0.55 + Math.random() * 0.35,
                kind: 'aura',
              });
              nextTailSparkCooldown = 0.08;
            }
          }
        }
      }

      // Exact fixed pixel-calibrated head anchors
      const eyeX = originX + dragonW * EYE_ANCHOR.x;
      const eyeY = originY + dragonH * EYE_ANCHOR.y;
      const nostrilLX = originX + dragonW * NOSTRIL_LEFT.x;
      const nostrilLY = originY + dragonH * NOSTRIL_LEFT.y;
      const nostrilRX = originX + dragonW * NOSTRIL_RIGHT.x;
      const nostrilRY = originY + dragonH * NOSTRIL_RIGHT.y;
      const mouthX = originX + dragonW * MOUTH_ANCHOR.x;
      const mouthY = originY + dragonH * MOUTH_ANCHOR.y;

      const boxCenterX = originX + dragonW * 0.505;
      const boxCenterY = originY + dragonH * 0.5;

      // Occasional shimmering energy wisps emitted from the mane/spine hairs
      nextManeCooldown -= dt;
      if (nextManeCooldown <= 0) {
        const [ax, ay] = MANE_SPINE_ANCHORS[Math.floor(Math.random() * MANE_SPINE_ANCHORS.length)];
        const sx = originX + dragonW * ax;
        const sy = originY + dragonH * ay;
        const driftAng = Math.atan2(ay - 0.5, ax - 0.5) + (Math.random() - 0.5) * 0.7;
        const spd = (14 + Math.random() * 20) * scaleRef;
        fires.push({
          x: sx,
          y: sy,
          vx: Math.cos(driftAng) * spd,
          vy: Math.sin(driftAng) * spd - 10 * scaleRef,
          size: (5 + Math.random() * 5) * scaleRef,
          endSize: (1.5 + Math.random() * 2) * scaleRef,
          alpha: 0.78,
          life: 0,
          maxLife: 0.65 + Math.random() * 0.45,
          kind: 'aura',
        });
        nextManeCooldown = isForgingBox ? 0.1 : 0.34 + Math.random() * 0.45;
      }

      // Flickering fiery wisps rising directly out of the glowing eye
      nextEyeSparkCooldown -= dt;
      if (nextEyeSparkCooldown <= 0) {
        const eyeAng = -Math.PI * 0.44 + (Math.random() - 0.5) * 0.65;
        const spd = (11 + Math.random() * 14) * scaleRef;
        fires.push({
          x: eyeX + (Math.random() - 0.5) * 1.5,
          y: eyeY + (Math.random() - 0.5) * 1.5,
          vx: Math.cos(eyeAng) * spd,
          vy: Math.sin(eyeAng) * spd,
          size: (3.0 + Math.random() * 2.5) * scaleRef,
          endSize: 0.9 * scaleRef,
          alpha: 0.88,
          life: 0,
          maxLife: 0.32 + Math.random() * 0.22,
          kind: Math.random() > 0.45 ? 'core' : 'ember',
        });
        nextEyeSparkCooldown = isBreathingFire ? 0.08 : 0.2 + Math.random() * 0.26;
      }

      // Periodic nostril smoke wisps
      nextSmokeCooldown -= dt;
      if (nextSmokeCooldown <= 0) {
        const useLeft = Math.random() > 0.4;
        spawnSmokePuff(
          useLeft ? nostrilLX : nostrilRX,
          useLeft ? nostrilLY : nostrilRY,
          isBreathingFire ? 1.25 : 0.95
        );
        nextSmokeCooldown = isBreathingFire ? 0.14 : 0.42 + Math.random() * 0.5;
      }

      // Mouth fire breath: shoots into the signal box when creating signal, otherwise outward
      if (isBreathingFire) {
        const angleToBox = Math.atan2(boxCenterY - mouthY, boxCenterX - mouthX);
        const targetAngle = isForgingBox ? angleToBox : 2.72;
        spawnFireJet(mouthX, mouthY, targetAngle, dragonW, isForgingBox);
        if (isForgingBox) {
          spawnBoxForgeSwirl(boxCenterX, boxCenterY, dragonW);
        }
      }

      // Render smoke wisps
      for (let i = smokes.length - 1; i >= 0; i--) {
        const s = smokes[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          smokes.splice(i, 1);
          continue;
        }
        const p = s.life / s.maxLife;
        s.x += s.vx * dt + Math.sin(elapsed * 4.0 + s.rot) * 7 * dt;
        s.y += s.vy * dt;
        s.vx *= 0.97;
        s.vy -= 9 * dt;
        s.rot += s.vRot * dt;
        const curSize = s.size + s.grow * p;
        const fade = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;

        ctx.save();
        ctx.globalAlpha = s.alpha * Math.max(0, fade);
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.drawImage(smokeSprites[s.tint], -curSize / 2, -curSize / 2, curSize, curSize);
        ctx.restore();
      }

      // Render additive eye shimmer, fire breath, forge swirl & mane sparks
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const eyeShimmer =
        0.55 + 0.25 * Math.sin(elapsed * 7.8) + 0.16 * Math.cos(elapsed * 13.5) + fireIntensity * 0.4;
      const eyeR = scaleRef * (9.5 + fireIntensity * 6.5);
      ctx.globalAlpha = Math.min(1, eyeShimmer);
      ctx.drawImage(eyeGlowSprite, eyeX - eyeR, eyeY - eyeR, eyeR * 2, eyeR * 2);

      if (fireIntensity > 0.02) {
        const throatR = scaleRef * (15 + fireIntensity * 12);
        ctx.globalAlpha = fireIntensity * 0.85;
        ctx.drawImage(fireCoreSprite, mouthX - throatR, mouthY - throatR, throatR * 2, throatR * 2);
      }

      for (let i = fires.length - 1; i >= 0; i--) {
        const f = fires[i];
        f.life += dt;
        if (f.life >= f.maxLife) {
          fires.splice(i, 1);
          continue;
        }
        const p = f.life / f.maxLife;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (f.kind === 'ember' || f.kind === 'aura') {
          f.vy -= 18 * dt;
          f.vx += Math.sin(elapsed * 8 + i) * 14 * dt;
        } else {
          f.vx *= 0.965;
          f.vy = f.vy * 0.965 - 12 * dt;
        }

        const sz = f.size + (f.endSize - f.size) * p;
        const fade = 1 - Math.pow(p, 1.5);
        ctx.globalAlpha = f.alpha * Math.max(0, fade);

        const sprite =
          f.kind === 'core'
            ? fireCoreSprite
            : f.kind === 'ember'
              ? emberSprite
              : f.kind === 'aura'
                ? maneSparkSprite
                : firePlumeSprite;
        ctx.drawImage(sprite, f.x - sz / 2, f.y - sz / 2, sz, sz);
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [src]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute -inset-x-[22%] -inset-y-[20%] w-[144%] h-[140%] pointer-events-none z-[7]"
      style={{
        filter: 'contrast(1.04) saturate(1.1) drop-shadow(0 0 8px rgba(255, 139, 197, 0.5))',
      }}
    />
  );
}
