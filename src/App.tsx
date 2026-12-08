import { useEffect, useRef, useState } from 'react';
import { BackgroundLayer } from './components/BackgroundLayer';
import { DragonSignalHud } from './components/DragonSignalHud';
import { PortalFxCanvas, PortalFxHandle } from './components/PortalFxCanvas';
import { ReopenOrb } from './components/ReopenOrb';
import {
  formatFullPeriod,
  getPeriodAndResult,
} from './utils/signalEngine';

export default function App() {
  const fxRef = useRef<PortalFxHandle | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [isOpen, setIsOpen] = useState(true);
  const [isCharging, setIsCharging] = useState(false);
  const [isRevealed, setIsRevealed] = useState(false);
  const [flashKey, setFlashKey] = useState(0);
  const [revealKey, setRevealKey] = useState(0);

  const [displayedPeriod, setDisplayedPeriod] = useState<string>(() => {
    const initial = getPeriodAndResult();
    return formatFullPeriod(initial.hashCode);
  });
  const [displayedNumber, setDisplayedNumber] = useState<number | null>(null);

  useEffect(() => {
    const updatePeriodBanner = () => {
      const result = getPeriodAndResult();
      const fullPeriod = formatFullPeriod(result.hashCode);
      setDisplayedPeriod((prev) => {
        if (displayedNumber === null || prev !== fullPeriod) {
          return fullPeriod;
        }
        return prev;
      });
    };

    const intervalId = window.setInterval(updatePeriodBanner, 3000);
    return () => window.clearInterval(intervalId);
  }, [displayedNumber]);

  const handleGenerate = () => {
    if (isCharging) return;
    setIsCharging(true);
    setIsRevealed(false);

    const completeReveal = () => {
      const result = getPeriodAndResult();
      const fullPeriod = formatFullPeriod(result.hashCode);
      setDisplayedPeriod(fullPeriod);
      setDisplayedNumber(result.singleNum);
      setIsCharging(false);
      setIsRevealed(true);
      setRevealKey((k) => k + 1);
      setFlashKey((k) => k + 1);
    };

    if (fxRef.current) {
      fxRef.current.triggerDeepPortalReveal(stageRef.current, completeReveal);
    } else {
      completeReveal();
    }
  };

  const handleClose = (wrapperEl: HTMLDivElement | null) => {
    if (wrapperEl && fxRef.current) {
      const r = wrapperEl.getBoundingClientRect();
      fxRef.current.triggerBurst(r.left + r.width / 2, r.top + r.height / 2, 30, true);
    }
    window.setTimeout(() => {
      setIsOpen(false);
    }, 260);
  };

  const handleReopen = (orbEl: HTMLButtonElement | null) => {
    if (orbEl && fxRef.current) {
      const r = orbEl.getBoundingClientRect();
      fxRef.current.triggerBurst(r.left + r.width / 2, r.top + r.height / 2, 24, false);
    }
    setIsOpen(true);
  };

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden select-none">
      <BackgroundLayer />
      <PortalFxCanvas ref={fxRef} />

      {flashKey > 0 && (
        <div
          key={flashKey}
          id="flash"
          aria-hidden="true"
          className="flash-burst-overlay fire fixed inset-0 z-[9998] pointer-events-none opacity-0"
        />
      )}

      <DragonSignalHud
        isOpen={isOpen}
        isCharging={isCharging}
        isRevealed={isRevealed}
        revealKey={revealKey}
        displayedPeriod={displayedPeriod}
        displayedNumber={displayedNumber}
        stageRef={stageRef}
        onGenerate={handleGenerate}
        onClose={handleClose}
      />

      <ReopenOrb
        visible={!isOpen}
        displayedNumber={displayedNumber}
        onReopen={handleReopen}
      />
    </main>
  );
}
