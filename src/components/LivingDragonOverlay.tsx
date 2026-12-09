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

    // Seamless continuous mesh renderer (WebGL1) so the tail joint never detaches and hair flows like wind
    const MESH_COLS = 56;
    const MESH_ROWS = 68;
    const glCanvas = document.createElement('canvas');
    const gl = glCanvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });

    let glProgram: WebGLProgram | null = null;
    let glVbo: WebGLBuffer | null = null;
    let glIbo: WebGLBuffer | null = null;
    let glTex: WebGLTexture | null = null;
    let glIndexCount = 0;
    let glTexUploaded = false;
    let uTimeLoc: WebGLUniformLocation | null = null;
    let uHairGustLoc: WebGLUniformLocation | null = null;
    let uFireIntensityLoc: WebGLUniformLocation | null = null;
    let uTailEnvLoc: WebGLUniformLocation | null = null;
    let uTailProgressLoc: WebGLUniformLocation | null = null;
    let uPadLoc: WebGLUniformLocation | null = null;

    if (gl) {
      const vsSource = `
        attribute vec2 aUv;
        uniform float uTime;
        uniform float uHairGust;
        uniform float uFireIntensity;
        uniform float uTailEnv;
        uniform float uTailProgress;
        uniform vec2 uPad;
        varying vec2 vUv;

        void main() {
          vUv = aUv;
          float u = aUv.x;
          float v = aUv.y;

          // 1) Strictly ONLY outermost hair / mane / fur wisps (head, skull, body scales & frame stay 100% STILL)
          float leftHair = smoothstep(0.055, 0.005, u) * smoothstep(0.92, 0.85, v);
          float rightSpineHair = smoothstep(0.925, 0.985, u) * smoothstep(0.73, 0.62, v);
          float headManeHair = smoothstep(0.905, 0.985, u) * smoothstep(0.35, 0.12, v);
          float topHair = smoothstep(0.052, 0.005, v);
          float bottomHair = smoothstep(0.945, 0.995, v) * smoothstep(0.73, 0.64, u);

          // Hard-lock the entire head, snout, brow, eye, nostrils, jaw & neck
          float headLockX = 1.0 - smoothstep(0.55, 0.62, u) * (1.0 - smoothstep(0.84, 0.91, u));
          float headLockY = 1.0 - smoothstep(0.045, 0.09, v) * (1.0 - smoothstep(0.26, 0.32, v));
          float headGuard = clamp(max(headLockX, headLockY), 0.0, 1.0);

          float wHair = min(
            1.0,
            max(max(leftHair, rightSpineHair), max(max(topHair, headManeHair), bottomHair))
          ) * headGuard;

          float windAmp = 0.0030 + 0.0055 * uHairGust + 0.0018 * uFireIntensity;
          float wind1 = sin(uTime * 2.4 + v * 11.0 - u * 7.0);
          float wind2 = sin(uTime * 4.0 + u * 13.0 + v * 6.0);
          float hairDx = wHair * windAmp * (wind1 * 0.72 + wind2 * 0.32);
          float hairDy = wHair * windAmp * 0.55 * cos(uTime * 2.1 + u * 9.5 - v * 8.0);

          // 2) Continuous serpentine tail tip motion pinned strictly to 0 at the joint (0.745, 0.875)
          float du = max(0.0, u - 0.745);
          float dv = v - 0.875;
          float rootLock = smoothstep(0.020, 0.155, du);
          float flankGuard = smoothstep(0.740, 0.820, v);
          float wTail = rootLock * flankGuard;

          float tailDist = length(vec2(du, dv * 0.85));
          float tailPhase = uTailProgress * 9.424778 - tailDist * 11.5;
          float tailDx = uTailEnv * wTail * (0.011 * cos(tailPhase) + 0.006);
          float tailDy = uTailEnv * wTail * (0.022 * sin(tailPhase));

          float finalU = u + hairDx + tailDx;
          float finalV = v + hairDy + tailDy;

          float ndcX = ((uPad.x + finalU) / (1.0 + 2.0 * uPad.x)) * 2.0 - 1.0;
          float ndcY = 1.0 - ((uPad.y + finalV) / (1.0 + 2.0 * uPad.y)) * 2.0;
          gl_Position = vec4(ndcX, ndcY, 0.0, 1.0);
        }
      `;

      const fsSource = `
        precision mediump float;
        uniform sampler2D uTex;
        varying vec2 vUv;
        void main() {
          gl_FragColor = texture2D(uTex, vUv);
        }
      `;

      const compileShader = (type: number, source: string) => {
        const shader = gl.createShader(type);
        if (!shader) return null;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          gl.deleteShader(shader);
          return null;
        }
        return shader;
      };

      const vs = compileShader(gl.VERTEX_SHADER, vsSource);
      const fs = compileShader(gl.FRAGMENT_SHADER, fsSource);
      if (vs && fs) {
        const prog = gl.createProgram();
        if (prog) {
          gl.attachShader(prog, vs);
          gl.attachShader(prog, fs);
          gl.linkProgram(prog);
          if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            glProgram = prog;
            uTimeLoc = gl.getUniformLocation(prog, 'uTime');
            uHairGustLoc = gl.getUniformLocation(prog, 'uHairGust');
            uFireIntensityLoc = gl.getUniformLocation(prog, 'uFireIntensity');
            uTailEnvLoc = gl.getUniformLocation(prog, 'uTailEnv');
            uTailProgressLoc = gl.getUniformLocation(prog, 'uTailProgress');
            uPadLoc = gl.getUniformLocation(prog, 'uPad');

            const verts = new Float32Array((MESH_COLS + 1) * (MESH_ROWS + 1) * 2);
            let vi = 0;
            for (let r = 0; r <= MESH_ROWS; r++) {
              const v = r / MESH_ROWS;
              for (let c = 0; c <= MESH_COLS; c++) {
                verts[vi++] = c / MESH_COLS;
                verts[vi++] = v;
              }
            }

            const indices = new Uint16Array(MESH_COLS * MESH_ROWS * 6);
            let ii = 0;
            for (let r = 0; r < MESH_ROWS; r++) {
              for (let c = 0; c < MESH_COLS; c++) {
                const i0 = r * (MESH_COLS + 1) + c;
                const i1 = i0 + 1;
                const i2 = i0 + (MESH_COLS + 1);
                const i3 = i2 + 1;
                indices[ii++] = i0;
                indices[ii++] = i2;
                indices[ii++] = i1;
                indices[ii++] = i1;
                indices[ii++] = i2;
                indices[ii++] = i3;
              }
            }
            glIndexCount = indices.length;

            glVbo = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, glVbo);
            gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

            glIbo = gl.createBuffer();
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, glIbo);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

            glTex = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, glTex);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          } else {
            gl.deleteProgram(prog);
          }
        }
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      }
    }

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

      // Occasional gentle wind gusts on the outer mane hairs / spines
      nextHairGustCooldown -= dt;
      if (nextHairGustCooldown <= 0) {
        hairGustTimerRef.current = 1.6;
        nextHairGustCooldown = 3.2 + Math.random() * 2.6;
      }
      let hairGust = 0;
      if (hairGustTimerRef.current > 0) {
        const progress = 1 - hairGustTimerRef.current / 1.6;
        hairGust = Math.sin(progress * Math.PI);
        hairGustTimerRef.current = Math.max(0, hairGustTimerRef.current - dt);
      }

      // Periodic dragon tail whip (2-3 times per minute) — continuous mesh pinned at joint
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

      // Render dragon: seamless continuous mesh (zero cuts/seams, joint stays fused)
      if (img.complete && img.naturalWidth > 0) {
        if (gl && glProgram && glVbo && glIbo && glTex) {
          if (!glTexUploaded) {
            gl.bindTexture(gl.TEXTURE_2D, glTex);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            glTexUploaded = true;
          }

          if (glCanvas.width !== canvas.width || glCanvas.height !== canvas.height) {
            glCanvas.width = canvas.width;
            glCanvas.height = canvas.height;
          }

          gl.viewport(0, 0, glCanvas.width, glCanvas.height);
          gl.disable(gl.DEPTH_TEST);
          gl.disable(gl.CULL_FACE);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);

          gl.useProgram(glProgram);
          gl.bindBuffer(gl.ARRAY_BUFFER, glVbo);
          const aUvLoc = gl.getAttribLocation(glProgram, 'aUv');
          gl.enableVertexAttribArray(aUvLoc);
          gl.vertexAttribPointer(aUvLoc, 2, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, glIbo);

          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, glTex);

          gl.uniform1f(uTimeLoc, elapsed);
          gl.uniform1f(uHairGustLoc, hairGust);
          gl.uniform1f(uFireIntensityLoc, fireIntensity);
          gl.uniform1f(uTailEnvLoc, tailEnv);
          gl.uniform1f(uTailProgressLoc, tailProgress);
          gl.uniform2f(uPadLoc, PAD_X, PAD_Y);

          gl.drawElements(gl.TRIANGLES, glIndexCount, gl.UNSIGNED_SHORT, 0);
          ctx.drawImage(glCanvas, 0, 0, cssW, cssH);
        } else {
          ctx.drawImage(img, originX, originY, dragonW, dragonH);
        }

        // Emit subtle shimmering trail sparks from the waving tail tip
        if (tailEnv > 0.16) {
          const tailDist = 0.2;
          const tailPhase = tailProgress * 9.424778 - tailDist * 11.5;
          const tipX =
            originX + dragonW * (0.93 + tailEnv * (0.017 * Math.cos(tailPhase) + 0.01));
          const tipY = originY + dragonH * (0.85 + tailEnv * (0.034 * Math.sin(tailPhase)));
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
      if (gl) {
        if (glTex) gl.deleteTexture(glTex);
        if (glVbo) gl.deleteBuffer(glVbo);
        if (glIbo) gl.deleteBuffer(glIbo);
        if (glProgram) gl.deleteProgram(glProgram);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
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
