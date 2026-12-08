import React, { useEffect, useRef, useState } from 'react';

interface ReopenOrbProps {
  visible: boolean;
  displayedNumber: number | null;
  onReopen: (orbEl: HTMLButtonElement | null) => void;
}

export function ReopenOrb({ visible, displayedNumber, onReopen }: ReopenOrbProps) {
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
      x: Math.min(Math.max(8, x), Math.max(8, w - 64)),
      y: Math.min(Math.max(8, y), Math.max(8, h - 64)),
    };
  };

  const applyTransform = (x: number, y: number) => {
    if (orbRef.current) {
      orbRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  };

  const initPos = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (posRef.current.x < 0 || posRef.current.y < 0) {
      posRef.current.x = w - 72;
      posRef.current.y = h - 84;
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
      aria-label="Show current result and reopen panel"
      className="fixed left-0 top-0 z-[9999] w-[56px] h-[56px] p-0 border-0 rounded-full bg-transparent cursor-grab active:cursor-grabbing touch-none select-none will-change-transform"
    >
      <div
        className="reopen-orb reopen-orb-bob relative w-full h-full rounded-full overflow-hidden flex items-center justify-center text-white bg-[#10090d]"
        style={{ animationPlayState: isDragging ? 'paused' : 'running' }}
      >
        <img
          src={`${import.meta.env.BASE_URL}assets/nexo/mascot.jpg`}
          alt="NEXO mascot"
          draggable={false}
          className="relative z-[2] w-[44px] h-[44px] rounded-full object-cover border-2 border-[#ffe0f0]/90 shadow-[0_0_12px_rgba(255,92,168,0.7)] pointer-events-none"
        />
        <span
          id="fabNum"
          className="absolute right-[1px] bottom-[1px] z-[3] w-[20px] h-[20px] rounded-full grid place-items-center text-[11px] font-black leading-none text-white border-[1.5px] border-[#fff0f8] pointer-events-none"
          style={{
            background: 'linear-gradient(145deg, #ff86ca, #c41c6c)',
            boxShadow: '0 2px 6px #080609',
          }}
        >
          {displayedNumber !== null ? displayedNumber : '₹'}
        </span>
      </div>
    </button>
  );
}
