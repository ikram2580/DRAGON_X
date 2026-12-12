import React, { useEffect, useRef, useState } from 'react';
import { SignalResult } from '../utils/signalEngine';

interface ReopenOrbProps {
  visible: boolean;
  activeSignal: SignalResult | null;
  onReopen: (orbEl: HTMLButtonElement | null) => void;
}

function getOrbColorStyle(signal: SignalResult | null) {
  if (signal?.sureShot === 'RED') {
    return {
      border: '1px solid rgba(244, 63, 94, 0.78)',
      glow: '0 0 18px rgba(244, 63, 94, 0.45)',
      arc: 'conic-gradient(from 0deg, transparent 0deg, transparent 155deg, #be123c 235deg, #f43f5e 315deg, #fff1f2 360deg)',
      text: signal.color === 'VIOLET' ? 'text-purple-300' : 'text-rose-300',
      tag: 'RED',
    };
  }
  if (signal?.sureShot === 'GREEN') {
    return {
      border: '1px solid rgba(34, 197, 94, 0.78)',
      glow: '0 0 18px rgba(34, 197, 94, 0.45)',
      arc: 'conic-gradient(from 0deg, transparent 0deg, transparent 155deg, #15803d 235deg, #22c55e 315deg, #f0fdf4 360deg)',
      text: signal.color === 'VIOLET' ? 'text-purple-300' : 'text-emerald-300',
      tag: 'GRN',
    };
  }
  if (signal?.sureShot === 'SMALL') {
    const digitText =
      signal.color === 'GREEN'
        ? 'text-emerald-300'
        : signal.color === 'RED'
          ? 'text-rose-300'
          : 'text-purple-300';
    return {
      border: '1px solid rgba(56, 189, 248, 0.78)',
      glow: '0 0 18px rgba(56, 189, 248, 0.45)',
      arc: 'conic-gradient(from 0deg, transparent 0deg, transparent 155deg, #0284c7 235deg, #38bdf8 315deg, #f0f9ff 360deg)',
      text: digitText,
      tag: 'SML',
    };
  }
  if (signal?.sureShot === 'BIG') {
    const digitText =
      signal.color === 'GREEN'
        ? 'text-emerald-300'
        : signal.color === 'RED'
          ? 'text-rose-300'
          : 'text-purple-300';
    return {
      border: '1px solid rgba(20, 184, 166, 0.78)',
      glow: '0 0 18px rgba(20, 184, 166, 0.45)',
      arc: 'conic-gradient(from 0deg, transparent 0deg, transparent 155deg, #0f766e 235deg, #2dd4bf 315deg, #f0fdfa 360deg)',
      text: digitText,
      tag: 'BIG',
    };
  }
  return {
    border: '1px solid rgba(255, 255, 255, 0.22)',
    glow: '0 0 14px rgba(0, 0, 0, 0.7)',
    arc: 'conic-gradient(from 0deg, transparent 0deg, transparent 140deg, #38bdf8 210deg, #fb7185 280deg, #34d399 340deg, #ffffff 360deg)',
    text: 'text-slate-100',
    tag: 'APEX',
  };
}

export function ReopenOrb({ visible, activeSignal, onReopen }: ReopenOrbProps) {
  const orbRef = useRef<HTMLButtonElement | null>(null);
  const posRef = useRef({ x: -1, y: -1 });
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef({
    dragging: false,
    moved: false,
    wasDragged: false,
    pointerId: -1,
    sx: 0,
    sy: 0,
    ox: 0,
    oy: 0,
    rafId: 0,
  });

  const clampPos = (x: number, y: number) => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    return {
      x: Math.min(Math.max(8, x), Math.max(8, w - 48)),
      y: Math.min(Math.max(8, y), Math.max(8, h - 48)),
    };
  };

  const applyTransform = (x: number, y: number) => {
    if (orbRef.current) {
      orbRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  };

  const initPos = () => {
    const w = window.innerWidth;
    if (posRef.current.x < 0 || posRef.current.y < 0) {
      posRef.current.x = w - 52;
      posRef.current.y = 76;
    }
    const clamped = clampPos(posRef.current.x, posRef.current.y);
    posRef.current = clamped;
    applyTransform(clamped.x, clamped.y);
  };

  useEffect(() => {
    if (visible) {
      initPos();
    }
  }, [visible]);

  useEffect(() => {
    const onResize = () => {
      if (posRef.current.x < 0 || posRef.current.y < 0) return;
      const clamped = clampPos(posRef.current.x, posRef.current.y);
      posRef.current = clamped;
      applyTransform(clamped.x, clamped.y);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (!visible) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    dragRef.current.dragging = true;
    dragRef.current.moved = false;
    dragRef.current.pointerId = e.pointerId;
    dragRef.current.sx = e.clientX;
    dragRef.current.sy = e.clientY;
    if (posRef.current.x < 0) initPos();
    dragRef.current.ox = posRef.current.x;
    dragRef.current.oy = posRef.current.y;
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore capture errors
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current.dragging || dragRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - dragRef.current.sx;
    const dy = e.clientY - dragRef.current.sy;
    if (Math.abs(dx) + Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    if (dragRef.current.rafId) cancelAnimationFrame(dragRef.current.rafId);
    dragRef.current.rafId = requestAnimationFrame(() => {
      const clamped = clampPos(dragRef.current.ox + dx, dragRef.current.oy + dy);
      posRef.current = clamped;
      applyTransform(clamped.x, clamped.y);
    });
  };

  const finishDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current.dragging) return;
    dragRef.current.dragging = false;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore release errors
    }
    if (dragRef.current.moved) {
      dragRef.current.wasDragged = true;
      window.setTimeout(() => {
        dragRef.current.wasDragged = false;
      }, 240);
    }
  };

  const handleClick = () => {
    if (dragRef.current.wasDragged) {
      dragRef.current.wasDragged = false;
      return;
    }
    onReopen(orbRef.current);
  };

  const orbStyle = getOrbColorStyle(activeSignal);

  return (
    <button
      ref={orbRef}
      id="reopen"
      type="button"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onClick={handleClick}
      aria-label="Open APEX Signal panel"
      className="fixed left-0 top-0 z-[9999] w-[40px] h-[40px] p-0 border-0 rounded-full bg-transparent cursor-grab active:cursor-grabbing touch-none select-none will-change-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
    >
      <div
        className="reopen-bezel relative w-full h-full rounded-full overflow-hidden flex items-center justify-center"
        style={{
          border: orbStyle.border,
          boxShadow: `0 8px 20px rgba(0, 0, 0, 0.8), ${orbStyle.glow}, inset 0 1px 0 rgba(255, 255, 255, 0.24)`,
        }}
      >
        <div
          aria-hidden="true"
          className="reopen-bezel-arc absolute inset-0 rounded-full pointer-events-none"
          style={{
            background: orbStyle.arc,
            animationPlayState: isDragging ? 'paused' : 'running',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[2px] left-[6px] right-[6px] h-[10px] rounded-full"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[3px] rounded-full border border-amber-300/25"
        />
        <div className="relative z-10 flex flex-col items-center justify-center leading-none">
          {activeSignal ? (
            <>
              <span className={`font-mono-tabular text-[15px] font-extrabold ${orbStyle.text}`}>
                {activeSignal.singleNum}
              </span>
              <span className="font-signal-display text-[8px] font-extrabold tracking-widest text-amber-100 mt-0.5">
                {orbStyle.tag}
              </span>
            </>
          ) : (
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-amber-300" fill="none">
              <path
                d="M4 13L7.5 6L12 9.5L16.5 6L20 13L15.5 18.5L12 16L8.5 18.5L4 13Z"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </div>
      </div>
    </button>
  );
}
