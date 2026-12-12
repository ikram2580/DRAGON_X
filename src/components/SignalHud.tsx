import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Lock,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import {
  MARKET_INTERVAL_SECONDS,
  MIN_DEPOSIT_BALANCE,
  SIGNAL_STAGE_VIDEO_URL,
  SITE_BACKGROUND_URL,
  SignalColor,
  SignalResult,
  SureShotValue,
  TELEGRAM_URL,
  isSafeTelegramUrl,
  isSafeTrustedSiteUrl,
} from '../utils/signalEngine';

interface SignalHudProps {
  isOpen: boolean;
  isUnlocked: boolean;
  isSyncing: boolean;
  needsManualVerify: boolean;
  lockError: string | null;
  isCharging: boolean;
  isRevealed: boolean;
  revealKey: number;
  displayedPeriod: string;
  activeSignal: SignalResult | null;
  chargingAccent?: SureShotValue | null;
  utcSeconds: number;
  stageRef: React.RefObject<HTMLDivElement | null>;
  onGenerate: () => void;
  onVerifyDeposit: (uid: string, amount: number) => void;
  onOpenRegister: () => void;
  onClose: (wrapperEl: HTMLDivElement | null) => void;
}

function getClientXY(e: PointerEvent | TouchEvent | React.PointerEvent | React.TouchEvent) {
  if ('touches' in e && e.touches.length) {
    return { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }
  if ('changedTouches' in e && e.changedTouches.length) {
    return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
  }
  if ('clientX' in e) {
    return { x: e.clientX, y: e.clientY };
  }
  return { x: 0, y: 0 };
}

function spawnButtonRipple(e: React.PointerEvent<HTMLButtonElement>) {
  const btn = e.currentTarget;
  const rect = btn.getBoundingClientRect();
  const ripple = document.createElement('span');
  ripple.className = 'ripple-circle';
  const size = Math.max(rect.width, rect.height) * 1.4;
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
  ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
  btn.appendChild(ripple);
  window.setTimeout(() => ripple.remove(), 480);
}

interface StageSignalTheme {
  accentHex: string;
  brightHex: string;
  deepHex: string;
  beamGradient: string;
  emitterGradStops: [string, string, string];
  textGradient: string;
  textGlow: string;
  accentTextClass: string;
  shockColorClass: string;
}

function getStageSignalTheme(sureShot: SureShotValue | null): StageSignalTheme {
  if (sureShot === 'RED') {
    return {
      accentHex: '#f43f5e',
      brightHex: '#fda4af',
      deepHex: '#9f1239',
      beamGradient:
        'linear-gradient(180deg, rgba(255,255,255,0.94) 0%, rgba(253,164,175,0.62) 38%, rgba(244,63,94,0.3) 78%, rgba(244,63,94,0) 100%)',
      emitterGradStops: ['#ffffff', '#fda4af', '#f43f5e'],
      textGradient: 'linear-gradient(180deg, #fff1f2 10%, #fda4af 54%, #f43f5e 100%)',
      textGlow: 'drop-shadow(0 2px 12px rgba(244, 63, 94, 0.65))',
      accentTextClass: 'text-rose-300',
      shockColorClass: 'text-rose-400',
    };
  }
  if (sureShot === 'GREEN') {
    return {
      accentHex: '#22c55e',
      brightHex: '#86efac',
      deepHex: '#15803d',
      beamGradient:
        'linear-gradient(180deg, rgba(255,255,255,0.94) 0%, rgba(134,239,172,0.62) 38%, rgba(34,197,94,0.3) 78%, rgba(34,197,94,0) 100%)',
      emitterGradStops: ['#ffffff', '#86efac', '#22c55e'],
      textGradient: 'linear-gradient(180deg, #f0fdf4 10%, #86efac 54%, #22c55e 100%)',
      textGlow: 'drop-shadow(0 2px 12px rgba(34, 197, 94, 0.65))',
      accentTextClass: 'text-emerald-300',
      shockColorClass: 'text-emerald-400',
    };
  }
  if (sureShot === 'SMALL') {
    return {
      accentHex: '#38bdf8',
      brightHex: '#bae6fd',
      deepHex: '#0369a1',
      beamGradient:
        'linear-gradient(180deg, rgba(255,255,255,0.94) 0%, rgba(125,211,252,0.62) 38%, rgba(56,189,248,0.3) 78%, rgba(56,189,248,0) 100%)',
      emitterGradStops: ['#ffffff', '#7dd3fc', '#0ea5e9'],
      textGradient: 'linear-gradient(180deg, #f0f9ff 10%, #7dd3fc 54%, #38bdf8 100%)',
      textGlow: 'drop-shadow(0 2px 12px rgba(56, 189, 248, 0.65))',
      accentTextClass: 'text-sky-300',
      shockColorClass: 'text-sky-400',
    };
  }
  if (sureShot === 'BIG') {
    return {
      accentHex: '#2dd4bf',
      brightHex: '#99f6e4',
      deepHex: '#0f766e',
      beamGradient:
        'linear-gradient(180deg, rgba(255,255,255,0.94) 0%, rgba(94,234,212,0.62) 38%, rgba(20,184,166,0.3) 78%, rgba(20,184,166,0) 100%)',
      emitterGradStops: ['#ffffff', '#99f6e4', '#14b8a6'],
      textGradient: 'linear-gradient(180deg, #f0fdfa 10%, #5eead4 54%, #14b8a6 100%)',
      textGlow: 'drop-shadow(0 2px 12px rgba(20, 184, 166, 0.65))',
      accentTextClass: 'text-teal-300',
      shockColorClass: 'text-teal-400',
    };
  }
  // Standby state before first signal click
  return {
    accentHex: '#38bdf8',
    brightHex: '#e2e8f0',
    deepHex: '#1e293b',
    beamGradient:
      'linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(186,230,253,0.56) 38%, rgba(56,189,248,0.24) 78%, rgba(56,189,248,0) 100%)',
    emitterGradStops: ['#ffffff', '#bae6fd', '#38bdf8'],
    textGradient: 'linear-gradient(180deg, #ffffff 10%, #cbd5e1 62%, #94a3b8 100%)',
    textGlow: 'drop-shadow(0 2px 10px rgba(148, 163, 184, 0.35))',
    accentTextClass: 'text-slate-300',
    shockColorClass: 'text-sky-300',
  };
}

interface DigitOrbTheme {
  accentHex: string;
  brightHex: string;
  sphereBg: string;
  sphereBorder: string;
  sphereShadow: string;
  ringConic: string;
  auraBg: string;
}

/**
 * Matches the ball sphere to the number's authentic game color:
 * - 1, 3, 7, 9 -> Emerald Green
 * - 2, 4, 6, 8 -> Crimson Red
 * - 0 -> Violet + Crimson split
 * - 5 -> Violet + Emerald split
 */
function getDigitOrbTheme(color: SignalColor | null, digit: number | null): DigitOrbTheme {
  if (color === 'GREEN') {
    return {
      accentHex: '#22c55e',
      brightHex: '#86efac',
      sphereBg:
        'radial-gradient(circle at 32% 24%, rgba(255,255,255,0.62) 0%, rgba(74,222,128,0.5) 32%, rgba(21,128,61,0.95) 74%, rgba(5,46,22,0.99) 100%)',
      sphereBorder: '1.5px solid rgba(134, 239, 172, 0.88)',
      sphereShadow: '0 0 22px rgba(34, 197, 94, 0.62), inset 0 1px 2px rgba(255, 255, 255, 0.58)',
      ringConic:
        'conic-gradient(from 0deg, transparent 0deg, transparent 150deg, #16a34a 230deg, #86efac 315deg, #f0fdf4 360deg)',
      auraBg:
        'radial-gradient(circle, rgba(34, 197, 94, 0.4) 0%, rgba(21, 128, 61, 0.16) 55%, transparent 74%)',
    };
  }
  if (color === 'RED') {
    return {
      accentHex: '#f43f5e',
      brightHex: '#fda4af',
      sphereBg:
        'radial-gradient(circle at 32% 24%, rgba(255,255,255,0.62) 0%, rgba(251,113,133,0.5) 32%, rgba(159,18,57,0.95) 74%, rgba(76,5,25,0.99) 100%)',
      sphereBorder: '1.5px solid rgba(253, 164, 175, 0.88)',
      sphereShadow: '0 0 22px rgba(244, 63, 94, 0.62), inset 0 1px 2px rgba(255, 255, 255, 0.58)',
      ringConic:
        'conic-gradient(from 0deg, transparent 0deg, transparent 150deg, #e11d48 230deg, #fda4af 315deg, #fff1f2 360deg)',
      auraBg:
        'radial-gradient(circle, rgba(244, 63, 94, 0.4) 0%, rgba(159, 18, 57, 0.16) 55%, transparent 74%)',
    };
  }
  if (color === 'VIOLET') {
    const splitBase = digit === 5 ? '#16a34a' : '#e11d48';
    const splitDeep = digit === 5 ? '#064e3b' : '#4c0519';
    return {
      accentHex: '#c084fc',
      brightHex: '#e9d5ff',
      sphereBg: `linear-gradient(135deg, ${splitBase} 0%, ${splitDeep} 48%, #7e22ce 52%, #4c1d95 100%)`,
      sphereBorder: '1.5px solid rgba(216, 180, 254, 0.9)',
      sphereShadow: '0 0 22px rgba(168, 85, 247, 0.62), inset 0 1px 2px rgba(255, 255, 255, 0.58)',
      ringConic:
        'conic-gradient(from 0deg, transparent 0deg, transparent 150deg, #a855f7 230deg, #e9d5ff 315deg, #faf5ff 360deg)',
      auraBg:
        'radial-gradient(circle, rgba(168, 85, 247, 0.42) 0%, rgba(126, 34, 206, 0.18) 55%, transparent 74%)',
    };
  }
  return {
    accentHex: '#94a3b8',
    brightHex: '#e2e8f0',
    sphereBg:
      'radial-gradient(circle at 32% 24%, rgba(255,255,255,0.45) 0%, rgba(148,163,184,0.28) 32%, rgba(15,23,42,0.95) 74%, rgba(2,6,23,0.99) 100%)',
    sphereBorder: '1.5px solid rgba(226, 232, 240, 0.45)',
    sphereShadow: '0 0 18px rgba(148, 163, 184, 0.25), inset 0 1px 2px rgba(255, 255, 255, 0.4)',
    ringConic:
      'conic-gradient(from 0deg, transparent 0deg, transparent 150deg, #38bdf8 230deg, #e2e8f0 315deg, #ffffff 360deg)',
    auraBg:
      'radial-gradient(circle, rgba(148, 163, 184, 0.22) 0%, rgba(56, 189, 248, 0.1) 55%, transparent 74%)',
  };
}

function CrestLogoMark() {
  return (
    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" aria-hidden="true">
      <path
        d="M3.5 13L7.5 5.5L12 9.5L16.5 5.5L20.5 13L15.5 19L12 16L8.5 19L3.5 13Z"
        stroke="#e2e8f0"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9.5 12L12 9.2L14.5 12L12 14.8L9.5 12Z" fill="#38bdf8" />
    </svg>
  );
}

/**
 * Sleek Stealth-Black Winged Crest with 1px Metallic Rim & Emitter Jewel.
 */
function ImperialCrestEmitter({
  isCharging,
  theme,
}: {
  isCharging: boolean;
  theme: StageSignalTheme;
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative z-30 flex flex-col items-center -mb-[10px] select-none"
    >
      <svg
        viewBox="0 0 164 36"
        className="w-[144px] h-[32px] drop-shadow-[0_4px_10px_rgba(0,0,0,0.9)]"
        fill="none"
      >
        <defs>
          <linearGradient id="wingMetalRim" x1="0" y1="0" x2="164" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="28%" stopColor="#94a3b8" />
            <stop offset="50%" stopColor="#f8fafc" />
            <stop offset="72%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>
          <radialGradient id="emitterCoreGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={theme.emitterGradStops[0]} />
            <stop offset="48%" stopColor={theme.emitterGradStops[1]} />
            <stop offset="100%" stopColor={theme.emitterGradStops[2]} />
          </radialGradient>
        </defs>

        {/* Left Wing Blade (Pure Black body, razor-thin rim) */}
        <path
          d="M62 21L12 11L29 20L19 25L62 27Z"
          fill="#04060a"
          stroke="url(#wingMetalRim)"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <path d="M58 17L24 10" stroke="#94a3b8" strokeOpacity="0.45" strokeWidth="0.8" strokeLinecap="round" />

        {/* Right Wing Blade */}
        <path
          d="M102 21L152 11L135 20L145 25L102 27Z"
          fill="#04060a"
          stroke="url(#wingMetalRim)"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <path d="M106 17L140 10" stroke="#94a3b8" strokeOpacity="0.45" strokeWidth="0.8" strokeLinecap="round" />

        {/* Central Faceted Shield */}
        <path
          d="M60 22L72 8L82 3L92 8L104 22L82 32L60 22Z"
          fill="#04060a"
          stroke="url(#wingMetalRim)"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path
          d="M72 13L82 7L92 13L82 22L72 13Z"
          fill="#090d16"
          stroke="#64748b"
          strokeOpacity="0.6"
          strokeWidth="0.8"
        />

        {/* Bottom Center Signal Emitter Lens */}
        <circle
          cx="82"
          cy="28"
          r={isCharging ? 4.8 : 3.4}
          fill="url(#emitterCoreGrad)"
          stroke="#ffffff"
          strokeWidth="0.8"
        />
      </svg>

      {isCharging && (
        <div
          className="crest-lens-flare absolute bottom-[2px] w-7 h-7 rounded-full pointer-events-none"
          style={{
            background: `radial-gradient(circle, rgba(255,255,255,0.95) 0%, ${theme.accentHex}99 42%, transparent 72%)`,
          }}
        />
      )}
    </div>
  );
}

/**
 * Razor-thin 1px corner rack brackets around the black outer block
 */
function ThinCornerRack() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-[2px] z-20">
      <span className="absolute top-0 left-0 w-2 h-2 rounded-tl-[3px] border-t border-l border-sky-400/75" />
      <span className="absolute top-0 right-0 w-2 h-2 rounded-tr-[3px] border-t border-r border-rose-400/75" />
      <span className="absolute bottom-0 left-0 w-2 h-2 rounded-bl-[3px] border-b border-l border-emerald-400/75" />
      <span className="absolute bottom-0 right-0 w-2 h-2 rounded-br-[3px] border-b border-r border-amber-400/75" />
    </div>
  );
}

function PrismCoreMedallion({
  signal,
  orbTheme,
  shockColorClass,
  isCharging,
  isRevealed,
  revealKey,
}: {
  signal: SignalResult | null;
  orbTheme: DigitOrbTheme;
  shockColorClass: string;
  isCharging: boolean;
  isRevealed: boolean;
  revealKey: number;
}) {
  return (
    <div className="relative w-[64px] h-[64px] shrink-0 flex items-center justify-center">
      <div
        aria-hidden="true"
        className="prism-aura absolute -inset-2 rounded-full pointer-events-none"
        style={{ background: orbTheme.auraBg }}
      />

      <svg
        viewBox="0 0 64 64"
        className="prism-ring-counter pointer-events-none"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M 11 21 A 23 23 0 0 1 25 9"
          stroke={orbTheme.brightHex}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M 53 21 A 23 23 0 0 0 39 9"
          stroke={orbTheme.accentHex}
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path
          d="M 11 43 A 23 23 0 0 0 25 55"
          stroke={orbTheme.accentHex}
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path
          d="M 53 43 A 23 23 0 0 1 39 55"
          stroke={orbTheme.brightHex}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="32" cy="4" r="1.8" fill={orbTheme.brightHex} />
        <circle cx="32" cy="60" r="1.6" fill={orbTheme.accentHex} />
      </svg>

      <svg
        viewBox="0 0 64 64"
        className="prism-ring-outer pointer-events-none"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="32"
          cy="32"
          r="30.5"
          stroke={orbTheme.accentHex}
          strokeOpacity="0.38"
          strokeWidth="0.7"
          strokeDasharray="2 3"
        />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <line
            key={deg}
            x1="32"
            y1="1.2"
            x2="32"
            y2={deg % 90 === 0 ? '5.2' : '3.5'}
            stroke={deg % 90 === 0 ? orbTheme.brightHex : orbTheme.accentHex}
            strokeOpacity={deg % 90 === 0 ? 0.92 : 0.55}
            strokeWidth={deg % 90 === 0 ? '1.25' : '0.8'}
            transform={`rotate(${deg} 32 32)`}
          />
        ))}
      </svg>

      <div
        aria-hidden="true"
        className="prism-ring-sweep pointer-events-none"
        style={{ background: orbTheme.ringConic }}
      />

      <div
        className={`prism-group absolute inset-0 pointer-events-none ${shockColorClass} ${
          isRevealed ? 'revealed' : ''
        }`}
      >
        <i className="prism-shock" />
        <i className="prism-shock s2" />
      </div>

      {isCharging ? (
        /* Concentrated tiny glowing light dot before expanding into the numbered orb */
        <div
          aria-label="Receiving light signal"
          className="crest-lens-flare relative z-10 w-3 h-3 rounded-full"
          style={{
            background: '#ffffff',
            boxShadow: `0 0 12px 3px #ffffff, 0 0 22px 7px ${orbTheme.accentHex}, 0 0 34px 10px ${orbTheme.brightHex}`,
          }}
        />
      ) : (
        <div
          key={revealKey}
          className={`relative z-10 w-[44px] h-[44px] rounded-full flex items-center justify-center select-none overflow-hidden ${
            signal ? 'orb-light-drop orb-colorful-alive' : ''
          }`}
          style={{
            background: orbTheme.sphereBg,
            border: orbTheme.sphereBorder,
            boxShadow: orbTheme.sphereShadow,
          }}
          aria-label={signal ? `Signal ${signal.singleNum}` : 'Signal Core'}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[2px] left-[7px] right-[7px] h-[11px] rounded-full"
            style={{
              background:
                'linear-gradient(180deg, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0) 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[3.5px] rounded-full border border-white/25"
          />
          {signal ? (
            <span className="font-mono-tabular text-[22px] font-extrabold leading-none tracking-tight text-white drop-shadow">
              {signal.singleNum}
            </span>
          ) : (
            <Sparkles className="w-4 h-4 text-slate-200/80 drop-shadow" strokeWidth={2.2} />
          )}
        </div>
      )}
    </div>
  );
}

function SignalGlyph({ sureShot, className }: { sureShot: SureShotValue; className: string }) {
  if (sureShot === 'BIG') {
    return <ArrowUpRight className={`w-4 h-4 shrink-0 ${className}`} strokeWidth={2.8} />;
  }
  if (sureShot === 'SMALL') {
    return <ArrowDownRight className={`w-4 h-4 shrink-0 ${className}`} strokeWidth={2.8} />;
  }
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`w-3.5 h-3.5 shrink-0 ${className}`}
      fill="currentColor"
    >
      <path d="M8 1L15 8L8 15L1 8L8 1Z" />
    </svg>
  );
}

export function SignalHud({
  isOpen,
  isUnlocked,
  isSyncing,
  needsManualVerify,
  lockError,
  isCharging,
  isRevealed,
  revealKey,
  displayedPeriod,
  activeSignal,
  chargingAccent = null,
  utcSeconds,
  stageRef,
  onGenerate,
  onVerifyDeposit,
  onOpenRegister,
  onClose,
}: SignalHudProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const dragSurfaceRef = useRef<HTMLElement | null>(null);

  const posRef = useRef({ x: 14, y: 56 });
  const dragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    initialX: 14,
    initialY: 56,
    rafId: 0,
  });

  const [isDragging, setIsDragging] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [animState, setAnimState] = useState<'idle' | 'opening' | 'hiding'>('opening');
  const [uidInput, setUidInput] = useState('');
  const [depositInput, setDepositInput] = useState(String(MIN_DEPOSIT_BALANCE));

  const applyPos = (x: number, y: number) => {
    if (wrapperRef.current) {
      wrapperRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  };

  const clampPanel = (left: number, top: number) => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    const w = rect?.width || 214;
    const h = rect?.height || 236;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 8;
    const topMargin = 8;
    return {
      left: Math.min(Math.max(margin, left), Math.max(margin, vw - w - margin)),
      top: Math.min(Math.max(topMargin, top), Math.max(topMargin, vh - h - margin)),
    };
  };

  const centerPanel = () => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    const w = rect?.width || 214;
    const h = rect?.height || 236;
    const clamped = clampPanel(
      Math.round((window.innerWidth - w) / 2),
      Math.round((window.innerHeight - h) / 2)
    );
    posRef.current = { x: clamped.left, y: clamped.top };
    applyPos(clamped.left, clamped.top);
  };

  useEffect(() => {
    if (isOpen) {
      setAnimState('opening');
      const id = window.setTimeout(() => {
        const clamped = clampPanel(posRef.current.x, posRef.current.y);
        posRef.current = { x: clamped.left, y: clamped.top };
        applyPos(clamped.left, clamped.top);
      }, 20);
      return () => window.clearTimeout(id);
    }
    const hideId = window.setTimeout(() => {
      setAnimState('idle');
    }, 240);
    return () => window.clearTimeout(hideId);
  }, [isOpen]);

  useEffect(() => {
    centerPanel();
    const t = window.setTimeout(centerPanel, 80);
    const onResize = () => {
      const clamped = clampPanel(posRef.current.x, posRef.current.y);
      posRef.current = { x: clamped.left, y: clamped.top };
      applyPos(clamped.left, clamped.top);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  useEffect(() => {
    const moveDrag = (e: PointerEvent | TouchEvent) => {
      if (!dragRef.current.active) return;
      const pt = getClientXY(e);
      const targetX = dragRef.current.initialX + (pt.x - dragRef.current.startX);
      const targetY = dragRef.current.initialY + (pt.y - dragRef.current.startY);
      if (e.cancelable) e.preventDefault();
      if (dragRef.current.rafId) cancelAnimationFrame(dragRef.current.rafId);
      dragRef.current.rafId = requestAnimationFrame(() => {
        const clamped = clampPanel(targetX, targetY);
        posRef.current = { x: clamped.left, y: clamped.top };
        applyPos(clamped.left, clamped.top);
      });
    };

    const endDrag = (e: PointerEvent | TouchEvent) => {
      if (!dragRef.current.active) return;
      dragRef.current.active = false;
      setIsDragging(false);
      if ('pointerId' in e && dragSurfaceRef.current) {
        try {
          dragSurfaceRef.current.releasePointerCapture(e.pointerId);
        } catch {
          // ignore release errors
        }
      }
    };

    window.addEventListener('pointermove', moveDrag);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    window.addEventListener('touchmove', moveDrag, { passive: false });
    window.addEventListener('touchend', endDrag);
    window.addEventListener('touchcancel', endDrag);

    return () => {
      window.removeEventListener('pointermove', moveDrag);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
      window.removeEventListener('touchmove', moveDrag);
      window.removeEventListener('touchend', endDrag);
      window.removeEventListener('touchcancel', endDrag);
    };
  }, []);

  const handleStartDrag = (e: React.PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('button, a, input')) return;
    const pt = getClientXY(e);
    dragRef.current.active = true;
    dragRef.current.startX = pt.x;
    dragRef.current.startY = pt.y;
    dragRef.current.initialX = posRef.current.x;
    dragRef.current.initialY = posRef.current.y;
    setIsDragging(true);
    if (dragSurfaceRef.current) {
      try {
        dragSurfaceRef.current.setPointerCapture(e.pointerId);
      } catch {
        // ignore capture errors
      }
    }
  };

  const handleCloseClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setAnimState('hiding');
    onClose(wrapperRef.current);
  };

  const handleToggleMinimize = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setIsMinimized((prev) => !prev);
  };

  const handlePrimaryAction = () => {
    if (!isUnlocked && needsManualVerify) {
      onVerifyDeposit(uidInput, Number(depositInput));
      return;
    }
    onGenerate();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onVerifyDeposit(uidInput, Number(depositInput));
    }
  };

  const periodSuffix = displayedPeriod ? displayedPeriod.slice(-4) : '----';
  const elapsed30 = utcSeconds % MARKET_INTERVAL_SECONDS;
  const secondsRemaining = MARKET_INTERVAL_SECONDS - 1 - elapsed30;
  const progressPct = Math.min(100, Math.max(4, ((elapsed30 + 1) / MARKET_INTERVAL_SECONDS) * 100));

  const displayedSureShot = isCharging
    ? (chargingAccent ?? activeSignal?.sureShot ?? null)
    : (activeSignal?.sureShot ?? null);
  const stageTheme = getStageSignalTheme(displayedSureShot);
  const orbTheme = getDigitOrbTheme(
    isCharging ? null : (activeSignal?.color ?? null),
    isCharging ? null : (activeSignal?.singleNum ?? null)
  );

  if (!isOpen && animState !== 'hiding') {
    return null;
  }

  return (
    <div
      ref={wrapperRef}
      id="mainWrapper"
      className="fixed z-[9990] left-0 top-0 flex items-center pointer-events-none will-change-transform"
      style={{ display: isOpen || animState === 'hiding' ? 'flex' : 'none' }}
    >
      <div
        id="animContainer"
        className={`relative flex flex-col items-center ${
          animState === 'hiding'
            ? 'hud-anim-exit'
            : animState === 'opening'
              ? 'hud-anim-enter'
              : 'hud-anim-idle'
        }`}
        style={{ animationPlayState: isDragging ? 'paused' : 'running' }}
        onAnimationEnd={() => {
          if (animState === 'opening' || animState === 'hiding') {
            setAnimState('idle');
          }
        }}
      >
        {/* Sleek Stealth-Black Winged Crest & Emitter Jewel */}
        <ImperialCrestEmitter isCharging={isCharging} theme={stageTheme} />

        {/* Pure Black Outer Block with Razor-Thin 1px Classic Edge/Corner Rim */}
        <div
          className={`hud-prism-frame w-[min(clamp(206px,56vw,228px),calc(100vw-16px))] ${
            isDragging ? 'scale-[1.015]' : ''
          }`}
        >
          <div
            aria-hidden="true"
            className="hud-prism-frame-spin"
            style={{
              animationPlayState: isDragging ? 'paused' : 'running',
            }}
          />

          <section
            ref={dragSurfaceRef}
            id="float"
            onPointerDown={handleStartDrag}
            aria-label="APEX Signal Panel"
            className={`hud-chrono-shell relative overflow-hidden p-2 pt-2.5 flex flex-col gap-1.5 cursor-grab active:cursor-grabbing touch-none select-none ${
              animState === 'hiding' ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
          >
            {/* Razor-Thin 1px Corner Rack */}
            <ThinCornerRack />

            {/* Volumetric Light Beam shooting from Crest Emitter down into Signal Box */}
            {isCharging && (
              <div
                aria-hidden="true"
                className="crest-beam-ray pointer-events-none absolute top-0 left-1/2 z-30 w-[56px] h-[142px]"
                style={{
                  background: stageTheme.beamGradient,
                  clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
                  filter: 'blur(2.5px)',
                }}
              />
            )}

            {/* Minimal Pure Black Header */}
            <div className="relative z-10 flex items-center justify-between gap-1 pb-1 border-b border-white/[0.08]">
              <div className="flex items-center gap-1.5 min-w-0">
                <div
                  aria-hidden="true"
                  className="w-[19px] h-[19px] rounded-[5px] bg-white/[0.04] border border-white/15 flex items-center justify-center shrink-0"
                >
                  <CrestLogoMark />
                </div>
                <span className="font-signal-display text-[14px] font-extrabold tracking-widest text-slate-100 whitespace-nowrap truncate">
                  APEX
                </span>
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  id="min"
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={handleToggleMinimize}
                  aria-label={isMinimized ? 'Expand' : 'Collapse'}
                  className="w-6 h-6 rounded-[5px] flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
                >
                  {isMinimized ? <Plus className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                </button>
                <button
                  id="close"
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={handleCloseClick}
                  aria-label="Minimize to orb"
                  className="w-6 h-6 rounded-[5px] flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Pure Black Period & 30s Countdown Bar */}
            <div className="relative z-10 rounded-md bg-black/70 border border-white/[0.08] px-2 py-1 overflow-hidden">
              <div className="flex items-center justify-between gap-2">
                <strong
                  id="periodText"
                  className="font-mono-tabular text-[12px] font-extrabold tracking-wider text-white whitespace-nowrap"
                >
                  #{periodSuffix}
                </strong>
                <span className="font-mono-tabular text-[11px] font-bold text-slate-300 whitespace-nowrap shrink-0">
                  00:{String(secondsRemaining).padStart(2, '0')}
                </span>
              </div>
              <div
                aria-hidden="true"
                className="mt-1 h-[1.5px] w-full rounded-full bg-white/[0.07] overflow-hidden"
              >
                <div
                  className="h-full rounded-full transition-[width] duration-300 ease-out"
                  style={{
                    width: `${progressPct}%`,
                    background: 'linear-gradient(90deg, #38bdf8, #34d399, #fb7185)',
                  }}
                />
              </div>
            </div>

            {/* Signal-Giving Video Box */}
            {!isMinimized && (
              <div
                ref={stageRef}
                id="stageContainer"
                className={`hud-video-stage relative z-10 h-[96px] rounded-[10px] overflow-hidden flex items-center justify-center px-2.5 ${
                  isCharging ? 'charging' : ''
                }`}
              >
                <video
                  src={SIGNAL_STAGE_VIDEO_URL}
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="auto"
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover object-center opacity-85 pointer-events-none"
                />

                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'radial-gradient(circle at 52% 50%, rgba(4, 7, 14, 0.14) 0%, rgba(4, 7, 14, 0.44) 68%, rgba(3, 5, 10, 0.72) 100%)',
                  }}
                />

                {isCharging && (
                  <div
                    aria-hidden="true"
                    className="prism-scan-bar pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                  />
                )}

                {!isUnlocked ? (
                  isSyncing ? (
                    <div
                      id="syncing-view"
                      className="relative z-10 w-full flex flex-col items-center justify-center gap-1.5 text-center"
                    >
                      <RefreshCw className="w-5 h-5 animate-spin text-sky-300" />
                      <span className="font-signal-display text-[11px] font-extrabold tracking-wider uppercase text-slate-200">
                        Checking Account &amp; {MIN_DEPOSIT_BALANCE}৳...
                      </span>
                    </div>
                  ) : needsManualVerify ? (
                    <div
                      id="lock-view"
                      className="relative z-10 w-full flex flex-col items-center justify-center gap-1.5"
                    >
                      <div className="flex items-center justify-center gap-1 w-full">
                        <Lock className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                        <span
                          id="error-msg"
                          className={`font-signal-display text-[10px] font-extrabold tracking-wide uppercase truncate ${
                            lockError ? 'text-rose-300' : 'text-sky-200'
                          }`}
                        >
                          {lockError || `SYSTEM LOCKED · MIN ${MIN_DEPOSIT_BALANCE}৳`}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 w-full">
                        <input
                          type="text"
                          value={uidInput}
                          onChange={(e) => setUidInput(e.target.value)}
                          onKeyDown={handleInputKeyDown}
                          onPointerDown={(e) => e.stopPropagation()}
                          placeholder="Account UID"
                          maxLength={24}
                          aria-label="New Account UID"
                          className="select-text flex-1 min-w-0 h-7 px-2 rounded-md bg-black/80 border border-white/25 text-[11px] font-mono-tabular text-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sky-400"
                        />
                        <input
                          type="number"
                          inputMode="numeric"
                          min={MIN_DEPOSIT_BALANCE}
                          value={depositInput}
                          onChange={(e) => setDepositInput(e.target.value)}
                          onKeyDown={handleInputKeyDown}
                          onPointerDown={(e) => e.stopPropagation()}
                          placeholder={`${MIN_DEPOSIT_BALANCE}+`}
                          aria-label="Deposit amount in Taka"
                          className="select-text w-[58px] shrink-0 h-7 px-1.5 rounded-md bg-black/80 border border-white/25 text-[11px] font-mono-tabular text-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400"
                        />
                      </div>
                      <span className="text-[9.5px] font-medium text-slate-300/90 leading-none">
                        Register &amp; deposit {MIN_DEPOSIT_BALANCE}৳+, then Verify
                      </span>
                    </div>
                  ) : (
                    <div
                      id="lock-view"
                      className="relative z-10 w-full flex flex-col items-center justify-center gap-1 text-center"
                    >
                      <Lock
                        className="w-5 h-5 text-sky-300 drop-shadow-[0_0_8px_rgba(56,189,248,0.65)]"
                        strokeWidth={2.2}
                      />
                      <span className="font-signal-display text-[12px] font-extrabold tracking-wider uppercase text-white drop-shadow">
                        SYSTEM LOCKED · {MIN_DEPOSIT_BALANCE}৳+
                      </span>
                      <span className="text-[10px] font-medium text-slate-300/90 leading-tight">
                        New registration &amp; deposit check
                      </span>
                    </div>
                  )
                ) : isCharging ? (
                  <div className="relative z-10 w-full flex items-center justify-center">
                    <PrismCoreMedallion
                      signal={null}
                      orbTheme={{
                        accentHex: stageTheme.accentHex,
                        brightHex: stageTheme.brightHex,
                        sphereBg: `radial-gradient(circle at 32% 24%, #ffffff 0%, ${stageTheme.brightHex}88 34%, ${stageTheme.deepHex}ee 76%, #05070c 100%)`,
                        sphereBorder: `1.5px solid ${stageTheme.brightHex}`,
                        sphereShadow: `0 0 24px ${stageTheme.accentHex}aa`,
                        ringConic: `conic-gradient(from 0deg, transparent 0deg, transparent 145deg, ${stageTheme.accentHex} 240deg, ${stageTheme.brightHex} 325deg, #ffffff 360deg)`,
                        auraBg: `radial-gradient(circle, ${stageTheme.accentHex}66 0%, transparent 72%)`,
                      }}
                      shockColorClass={stageTheme.shockColorClass}
                      isCharging={true}
                      isRevealed={false}
                      revealKey={revealKey}
                    />
                  </div>
                ) : activeSignal ? (
                  <div
                    key={revealKey}
                    className="relative z-10 w-full flex items-center justify-between gap-2"
                  >
                    <PrismCoreMedallion
                      signal={activeSignal}
                      orbTheme={orbTheme}
                      shockColorClass={stageTheme.shockColorClass}
                      isCharging={false}
                      isRevealed={isRevealed}
                      revealKey={revealKey}
                    />

                    {/* Translucent Glass-Style Typography Only (No Box Behind Text so Video Eyes Stay Visible) */}
                    <div className="signal-glass-reveal flex-1 min-w-0 flex items-center justify-end gap-1 pr-0.5">
                      <SignalGlyph
                        sureShot={activeSignal.sureShot}
                        className={`${stageTheme.accentTextClass} opacity-90 drop-shadow-[0_1px_6px_rgba(255,255,255,0.45)]`}
                      />
                      <span
                        className="font-signal-display text-[30px] font-extrabold leading-none whitespace-nowrap bg-clip-text text-transparent"
                        style={{
                          backgroundImage: `linear-gradient(180deg, rgba(255, 255, 255, 0.92) 8%, ${stageTheme.brightHex}bb 52%, ${stageTheme.accentHex}88 100%)`,
                          WebkitTextStroke: '0.65px rgba(255, 255, 255, 0.56)',
                          filter: `drop-shadow(0 2px 10px ${stageTheme.accentHex}99)`,
                        }}
                      >
                        {activeSignal.sureShot}
                      </span>
                    </div>
                  </div>
                ) : (
                  /* Clean Standby Core (No Extra Text) */
                  <div className="relative z-10 w-full flex items-center justify-center">
                    <PrismCoreMedallion
                      signal={null}
                      orbTheme={orbTheme}
                      shockColorClass={stageTheme.shockColorClass}
                      isCharging={false}
                      isRevealed={false}
                      revealKey={0}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Pure Black Action Dock */}
            <div id="dockWrapper" className="relative z-10 flex items-center gap-1.5">
              <button
                id="generateBtn"
                type="button"
                disabled={isCharging || isSyncing}
                onPointerDown={spawnButtonRipple}
                onClick={handlePrimaryAction}
                className="btn-sheen relative overflow-hidden flex-1 h-[34px] px-2.5 rounded-lg border border-white/15 bg-[#0b0f17] hover:bg-[#121824] text-white flex items-center justify-center gap-1.5 font-signal-display text-[12px] font-extrabold tracking-wider uppercase whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                {isCharging || isSyncing ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0 text-slate-300" />
                ) : !isUnlocked ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-sky-300" strokeWidth={2.3} />
                    <span>{needsManualVerify ? 'Verify' : 'Activate'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 shrink-0 text-slate-200" strokeWidth={2.3} />
                    <span>Signal</span>
                  </>
                )}
              </button>

              {!isUnlocked && (
                <a
                  href={isSafeTrustedSiteUrl(SITE_BACKGROUND_URL) ? SITE_BACKGROUND_URL : '#'}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onOpenRegister}
                  aria-label="Register new account"
                  title="Register New Account"
                  className="h-[34px] px-2 rounded-lg border border-sky-400/35 bg-[#0b0f17] hover:bg-[#121824] text-sky-300 flex items-center justify-center gap-1 font-signal-display text-[11px] font-extrabold tracking-wider uppercase whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                >
                  <UserPlus className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                  <span>Reg</span>
                </a>
              )}

              <a
                href={isSafeTelegramUrl(TELEGRAM_URL) ? TELEGRAM_URL : '#'}
                target="_blank"
                rel="noopener noreferrer nofollow"
                onPointerDown={(e) => e.stopPropagation()}
                aria-label="Telegram"
                className="w-[34px] h-[34px] rounded-lg border border-white/15 bg-[#0b0f17] hover:bg-[#121824] text-slate-200 flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" className="w-3.5 h-3.5 fill-current">
                  <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
                </svg>
              </a>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
