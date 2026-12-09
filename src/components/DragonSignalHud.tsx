import React, { useEffect, useRef, useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { getDigitBallSrc, isSafeTelegramUrl, TELEGRAM_URL } from '../utils/signalEngine';
import { LivingDragonOverlay } from './LivingDragonOverlay';

interface DragonSignalHudProps {
  isOpen: boolean;
  isUnlocked: boolean;
  isSyncing: boolean;
  lockError: boolean;
  isCharging: boolean;
  isRevealed: boolean;
  revealKey: number;
  displayedPeriod: string;
  displayedNumber: number | null;
  stageRef: React.RefObject<HTMLDivElement | null>;
  onGenerate: () => void;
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
  const size = Math.max(rect.width, rect.height) * 1.45;
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
  ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
  btn.appendChild(ripple);
  window.setTimeout(() => ripple.remove(), 580);
}

export function DragonSignalHud({
  isOpen,
  isUnlocked,
  isSyncing,
  lockError,
  isCharging,
  isRevealed,
  revealKey,
  displayedPeriod,
  displayedNumber,
  stageRef,
  onGenerate,
  onClose,
}: DragonSignalHudProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const dragSurfaceRef = useRef<HTMLElement | null>(null);

  const posRef = useRef({ x: 16, y: 80 });
  const dragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    initialX: 16,
    initialY: 80,
    rafId: 0,
  });

  const [isDragging, setIsDragging] = useState(false);
  const [animState, setAnimState] = useState<'idle' | 'opening' | 'hiding'>('opening');

  const applyPos = (x: number, y: number) => {
    if (wrapperRef.current) {
      wrapperRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  };

  const clampPanel = (left: number, top: number) => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    const w = rect?.width || 272;
    const h = rect?.height || 330;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 8;
    const topMargin = 20;
    return {
      left: Math.min(Math.max(margin, left), Math.max(margin, vw - w - margin)),
      top: Math.min(Math.max(topMargin, top), Math.max(topMargin, vh - h - margin)),
    };
  };

  const centerPanel = () => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    const w = rect?.width || 272;
    const h = rect?.height || 330;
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
    if ((e.target as HTMLElement).closest('button')) return;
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

  const handleCloseClick = (e: React.PointerEvent<HTMLButtonElement> | React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setAnimState('hiding');
    onClose(wrapperRef.current);
  };

  const periodDigits = displayedPeriod ? displayedPeriod.slice(-4) : 'READY…';

  if (!isOpen && animState !== 'hiding') {
    return null;
  }

  return (
    <div
      ref={wrapperRef}
      id="mainWrapper"
      className="fixed z-20 left-0 top-0 flex items-center select-none touch-none will-change-transform"
      style={{ display: isOpen || animState === 'hiding' ? 'flex' : 'none' }}
    >
      <div
        id="animContainer"
        className={`relative ${
          animState === 'hiding'
            ? 'hud-anim-hiding'
            : animState === 'opening'
              ? 'hud-anim-opening'
              : 'hud-anim-float'
        }`}
        style={{ animationPlayState: isDragging ? 'paused' : 'running' }}
        onAnimationEnd={() => {
          if (animState === 'opening') setAnimState('idle');
        }}
      >
        <section
          ref={dragSurfaceRef}
          id="float"
          onPointerDown={handleStartDrag}
          className="relative w-[min(clamp(242px,60vw,292px),calc(100vw-24px))] aspect-[800/970] cursor-grab active:cursor-grabbing touch-none select-none"
          style={{ filter: 'drop-shadow(0 18px 28px rgba(0, 0, 0, 0.48))' }}
        >
          {/* Living Rose Quartz Dragon Frame Overlay — serpentine motion, nostril smoke & fire breath */}
          <LivingDragonOverlay
            src={`${import.meta.env.BASE_URL}assets/nexo/rose_dragon.png`}
            triggerFireSignal={revealKey}
            isActiveCharge={isCharging || isSyncing}
          />

          {/* Inner Aperture HUD Content — cleanly inset so dragon wings, filigree & head stay completely visible */}
          <div className="absolute left-[22.5%] right-[21.5%] top-[18.5%] bottom-[16.5%] z-[5] flex flex-col items-center justify-between py-1 px-1">
            {/* Compact Upper-Left Period Tag (clear of top-right dragon head) */}
            <div
              className="self-start ml-0.5 mt-0.5 flex items-center gap-1 px-1.5 py-[2px] rounded-md border border-[#f7b3d5]/65"
              style={{
                background: 'linear-gradient(145deg, rgba(45, 16, 36, 0.72), rgba(95, 29, 70, 0.62))',
                backdropFilter: 'blur(6px)',
                boxShadow: '0 2px 8px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.16)',
              }}
            >
              <span className="text-[6px] font-extrabold tracking-[0.9px] text-[#ffd6e9] uppercase">
                PERIOD
              </span>
              <strong
                id="periodText"
                className="font-period text-[10px] font-extrabold tracking-[1px] text-[#fff8f2]"
                style={{ textShadow: '0 0 8px rgba(255, 127, 189, 0.75)' }}
              >
                {periodDigits}
              </strong>
            </div>

            {/* Compact Center Signal Box — Lock/Verification or Unlocked Signal */}
            <div
              ref={stageRef}
              id="stageContainer"
              className={`signal-stage-box relative w-[88%] max-w-[144px] h-[112px] rounded-[13px] overflow-hidden flex items-center justify-center z-[5] ${
                isCharging || isSyncing ? 'charging' : ''
              }`}
            >
              {/* Delicate Corner HUD Ticks */}
              <div className="corner-ticks-rose absolute inset-[5px] pointer-events-none z-[4] opacity-75" />

              {/* Scaled Portal Reactor Rings */}
              <div
                id="heroReactor"
                className={`hud-reactor-group absolute inset-0 z-[2] grid place-items-center pointer-events-none ${
                  isRevealed ? 'revealed-state' : ''
                }`}
              >
                <div className="tunnel-ring-rose" />
                <div className="tunnel-ring-rose t2" />
                <div className="tunnel-ring-rose t3" />
                <div className="sonar-ring-rose" />
                <div className="sonar-ring-rose w2" />
                <div className="ring-gleam-rose" />
                <div className="fire-forge-core absolute inset-0 rounded-full" />
                <i className="shock-rose" />
                <i className="shock-rose s2" />
                <i className="shock-rose s3" />
                <i className="reticle-rose" />
              </div>

              {/* Center State: Syncing / Locked / Unlocked Signal */}
              {isSyncing ? (
                <div
                  id="syncing-view"
                  className="relative z-[8] w-full h-full px-2 py-1.5 flex flex-col items-center justify-center text-center gap-1.5 bg-[#140712]/55"
                >
                  <div
                    className="w-[30px] h-[30px] rounded-full grid place-items-center border border-[#ffd6ea]/75 bg-[#521539]/75 animate-pulse"
                    style={{ boxShadow: '0 0 14px rgba(255, 92, 168, 0.55)' }}
                  >
                    <ShieldCheck className="w-4 h-4 text-[#ffe6f3]" strokeWidth={2.4} />
                  </div>
                  <div className="text-[7px] font-black tracking-[0.7px] text-[#ffe2f1] uppercase leading-tight">
                    CHECKING...
                  </div>
                </div>
              ) : !isUnlocked ? (
                <div
                  id="lock-view"
                  className="relative z-[8] w-full h-full px-2 py-2 flex flex-col items-center justify-center text-center gap-1.5 bg-[#140611]/55"
                >
                  <div
                    className="w-[32px] h-[32px] rounded-full grid place-items-center border border-[#ffc8e4]/90 bg-gradient-to-b from-[#ff7ac2]/40 to-[#4f1035]/85 shrink-0"
                    style={{ boxShadow: '0 0 14px rgba(255, 92, 168, 0.58)' }}
                  >
                    <Lock className="w-[18px] h-[18px] text-[#fff4fa]" strokeWidth={2.5} />
                  </div>

                  <div className="flex flex-col items-center gap-[3px]">
                    <div className="text-[6.6px] font-black tracking-[0.55px] text-[#fff2f9] uppercase leading-[1.35]">
                      REGISTER NEW ACCOUNT
                      <br />
                      DEPOSIT 300 TK
                    </div>
                    {lockError && (
                      <div
                        id="error-msg"
                        className="text-[5.8px] font-black tracking-[0.5px] uppercase text-[#ff8cc6] leading-none"
                        style={{ textShadow: '0 0 8px rgba(255, 92, 168, 0.7)' }}
                      >
                        MIN 300 TK NEEDED
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="relative z-[8] grid place-items-center w-full h-full">
                  {displayedNumber !== null ? (
                    <div
                      key={revealKey}
                      className="ball-portal-enter grid place-items-center"
                      aria-label={`Result ${displayedNumber}`}
                    >
                      <img
                        src={getDigitBallSrc(displayedNumber)}
                        alt={`Result ${displayedNumber}`}
                        draggable={false}
                        className="result-ball-img w-[50px] h-[50px] object-contain"
                      />
                    </div>
                  ) : (
                    <div
                      className="w-[44px] h-[44px] rounded-full grid place-items-center border border-[#ffd6ea]/75 text-[22px] font-black text-[#fff7fb]"
                      style={{
                        background:
                          'radial-gradient(ellipse at 36% 24%, rgba(255,255,255,0.65) 0 8%, transparent 30%), radial-gradient(ellipse at 50% 50%, rgba(255, 198, 228, 0.45), rgba(190, 38, 114, 0.62) 60%, rgba(56, 12, 38, 0.85) 100%)',
                        boxShadow:
                          '0 0 14px rgba(255, 120, 192, 0.55), inset 0 1px 4px rgba(255, 255, 255, 0.65)',
                        textShadow: '0 1px 4px rgba(64, 8, 36, 0.8)',
                      }}
                      aria-label="Pending result"
                    >
                      ₹
                    </div>
                  )}
                </div>
              )}

              {/* Icon-only Telegram Support Link (no visible username) */}
              <a
                href={isSafeTelegramUrl(TELEGRAM_URL) ? TELEGRAM_URL : '#'}
                target="_blank"
                rel="noopener noreferrer nofollow"
                onPointerDown={(e) => e.stopPropagation()}
                aria-label="Telegram Support"
                className="absolute bottom-1.5 right-1.5 z-[10] w-[20px] h-[20px] rounded-full grid place-items-center border border-[#7dd3fc]/65 bg-[#0c1c2e]/85 hover:bg-[#14304d]/95 transition-colors cursor-pointer"
                style={{ boxShadow: '0 2px 8px rgba(14, 165, 233, 0.35)' }}
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="w-2.5 h-2.5 fill-[#38bdf8] -translate-x-[0.5px]"
                >
                  <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
                </svg>
              </a>
            </div>

            {/* Compact Lower Action Dock — Positioned above bottom dragon tail & wing curls */}
            <div
              id="dockWrapper"
              className="relative z-[12] w-[90%] max-w-[140px] grid grid-cols-2 gap-1.5 mb-0.5"
            >
              <button
                id="generateBtn"
                type="button"
                disabled={isCharging || isSyncing}
                onPointerDown={spawnButtonRipple}
                onClick={onGenerate}
                className="btn-gleam relative overflow-hidden h-[30px] rounded-full border border-[#ffe5f2]/90 flex items-center justify-center gap-1 text-[8px] font-black tracking-[0.75px] text-white cursor-pointer whitespace-nowrap active:scale-95 transition-transform disabled:opacity-75 disabled:cursor-not-allowed"
                style={{
                  background:
                    isCharging || isSyncing
                      ? 'linear-gradient(180deg, #52183a, #24091a)'
                      : 'linear-gradient(135deg, #ffd7ec, #f14e9b 45%, #871c58)',
                  boxShadow:
                    isCharging || isSyncing
                      ? 'inset 0 0 0 1px rgba(255, 168, 214, 0.45)'
                      : '0 4px 12px rgba(255, 81, 169, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.8)',
                  textShadow: '0 1px 2px rgba(65, 4, 34, 0.85)',
                }}
              >
                <span className="text-[10px] leading-none">
                  {isCharging || isSyncing || !isUnlocked || displayedNumber === null ? '✦' : '›'}
                </span>
                <span>
                  {isSyncing
                    ? 'CHECKING...'
                    : isCharging
                      ? '...'
                      : !isUnlocked
                        ? 'ACTIVATE'
                        : displayedNumber === null
                          ? 'START »'
                          : 'NEXT »'}
                </span>
              </button>

              <button
                id="close"
                type="button"
                title="Hide panel"
                onPointerDown={spawnButtonRipple}
                onClick={handleCloseClick}
                className="relative overflow-hidden h-[30px] rounded-full border border-[#e8a5cc]/85 flex items-center justify-center gap-1 text-[8.5px] font-black tracking-[0.7px] text-[#fff2f8] cursor-pointer whitespace-nowrap active:scale-95 transition-transform"
                style={{
                  background: 'linear-gradient(145deg, #48203b, #170a19)',
                  boxShadow: '0 4px 10px rgba(0, 0, 0, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.16)',
                  textShadow: '0 1px 2px #090309',
                }}
              >
                <span>× CLOSE</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
