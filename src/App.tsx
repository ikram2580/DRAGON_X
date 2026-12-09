import { useEffect, useRef, useState } from 'react';
import { BackgroundLayer } from './components/BackgroundLayer';
import { DragonSignalHud } from './components/DragonSignalHud';
import { PortalFxCanvas, PortalFxHandle } from './components/PortalFxCanvas';
import { ReopenOrb } from './components/ReopenOrb';
import {
  MIN_DEPOSIT_BALANCE,
  REQUIRE_DEPOSIT_LOCK,
  SAFE_IFRAME_SANDBOX,
  SITE_BACKGROUND_URL,
  formatFullPeriod,
  getPeriodAndResult,
  isSafeTrustedSiteUrl,
} from './utils/signalEngine';

export default function App() {
  const fxRef = useRef<PortalFxHandle | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const verifyTimerRef = useRef<number | null>(null);
  const verifiedDepositRef = useRef<boolean>(!REQUIRE_DEPOSIT_LOCK);
  const checkingRef = useRef<boolean>(false);

  const [isOpen, setIsOpen] = useState(true);
  const [isUnlocked, setIsUnlocked] = useState(!REQUIRE_DEPOSIT_LOCK);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lockError, setLockError] = useState(false);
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

  useEffect(() => {
    return () => {
      if (verifyTimerRef.current !== null) {
        window.clearTimeout(verifyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const enforceIframeIntegrity = () => {
      const iframe = document.getElementById('siteBackground') as HTMLIFrameElement | null;
      if (!iframe) return;

      const currentSrc = iframe.getAttribute('src') || '';
      const currentSandbox = iframe.getAttribute('sandbox') || '';
      const srcTampered = !isSafeTrustedSiteUrl(currentSrc);
      const sandboxTampered = currentSandbox !== SAFE_IFRAME_SANDBOX;

      if (srcTampered || sandboxTampered) {
        if (srcTampered) {
          iframe.setAttribute('src', SITE_BACKGROUND_URL);
        }
        if (sandboxTampered) {
          iframe.setAttribute('sandbox', SAFE_IFRAME_SANDBOX);
        }
        checkingRef.current = false;
        verifiedDepositRef.current = false;
        setIsSyncing(false);
        setIsUnlocked(false);
        setDisplayedNumber(null);
        setLockError(true);
      }
    };

    enforceIframeIntegrity();
    const iframe = document.getElementById('siteBackground');
    if (!iframe) return;

    const observer = new MutationObserver(enforceIframeIntegrity);
    observer.observe(iframe, {
      attributes: true,
      attributeFilter: ['src', 'sandbox'],
    });

    return () => observer.disconnect();
  }, []);

  const triggerSignalReveal = () => {
    if (isCharging || (REQUIRE_DEPOSIT_LOCK && !verifiedDepositRef.current)) return;
    setIsCharging(true);
    setIsRevealed(false);

    const completeReveal = () => {
      if (REQUIRE_DEPOSIT_LOCK && !verifiedDepositRef.current) {
        setIsCharging(false);
        return;
      }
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

  const isTrustedSiteUrl = (url: string) => isSafeTrustedSiteUrl(url);

  const checkRealBalance = () => {
    if (checkingRef.current || isSyncing || isCharging) return;
    if (isUnlocked && (!REQUIRE_DEPOSIT_LOCK || verifiedDepositRef.current)) {
      triggerSignalReveal();
      return;
    }

    checkingRef.current = true;
    verifiedDepositRef.current = false;
    setIsUnlocked(false);
    setDisplayedNumber(null);
    setLockError(false);
    setIsSyncing(true);

    const iframe = document.getElementById('siteBackground') as HTMLIFrameElement | null;
    const rawSrc = iframe?.getAttribute('src') || '';
    const isTrustedOrigin = isTrustedSiteUrl(rawSrc);

    if (iframe && !isTrustedOrigin) {
      iframe.src = SITE_BACKGROUND_URL;
    }

    const finalizeLocked = () => {
      checkingRef.current = false;
      verifiedDepositRef.current = false;
      setIsSyncing(false);
      setIsUnlocked(false);
      setDisplayedNumber(null);
      setLockError(true);
      if (iframe && !isTrustedSiteUrl(iframe.getAttribute('src') || '')) {
        iframe.src = SITE_BACKGROUND_URL;
      }
    };

    try {
      let currentBalance = 0;

      if (isTrustedOrigin) {
        const iframeDocument = iframe?.contentDocument || iframe?.contentWindow?.document;
        const iframeHref = iframe?.contentWindow?.location?.href || '';
        const sameTrustedOrigin = isTrustedSiteUrl(iframeHref);
        const balanceElement = sameTrustedOrigin
          ? (iframeDocument?.querySelector('.balance, .amount, #balance') as HTMLElement | null)
          : null;

        if (balanceElement) {
          const rawText = balanceElement.innerText || balanceElement.textContent || '';
          const parsed = parseFloat(rawText.replace(/[^0-9.]/g, ''));
          currentBalance = Number.isFinite(parsed) ? parsed : 0;
        }
      }

      verifyTimerRef.current = window.setTimeout(() => {
        if (currentBalance >= MIN_DEPOSIT_BALANCE) {
          checkingRef.current = false;
          verifiedDepositRef.current = true;
          setIsSyncing(false);
          setIsUnlocked(true);
          setLockError(false);
          triggerSignalReveal();
        } else {
          finalizeLocked();
        }
      }, 3500);
    } catch {
      verifyTimerRef.current = window.setTimeout(() => {
        finalizeLocked();
      }, 3000);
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
        isUnlocked={isUnlocked}
        isSyncing={isSyncing}
        lockError={lockError}
        isCharging={isCharging}
        isRevealed={isRevealed}
        revealKey={revealKey}
        displayedPeriod={displayedPeriod}
        displayedNumber={displayedNumber}
        stageRef={stageRef}
        onGenerate={checkRealBalance}
        onClose={handleClose}
      />

      <ReopenOrb
        visible={!isOpen}
        displayedNumber={isUnlocked ? displayedNumber : null}
        onReopen={handleReopen}
      />
    </main>
  );
}
