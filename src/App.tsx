import { useEffect, useRef, useState } from 'react';
import { BackgroundLayer } from './components/BackgroundLayer';
import { PortalFxCanvas, PortalFxHandle } from './components/PortalFxCanvas';
import { ReopenOrb } from './components/ReopenOrb';
import { SignalHud } from './components/SignalHud';
import {
  MIN_DEPOSIT_BALANCE,
  REQUIRE_DEPOSIT_LOCK,
  SAFE_IFRAME_SANDBOX,
  SITE_BACKGROUND_URL,
  SignalResult,
  getPeriodAndResult,
  getSlotMeta,
  isSafeTrustedSiteUrl,
} from './utils/signalEngine';

const DEPOSIT_STORAGE_KEY = 'apex_deposit_unlock_v1';

interface StoredVerification {
  uid: string;
  amount: number;
  minBalance: number;
  verifiedAt: number;
}

function readStoredUnlock(): boolean {
  if (!REQUIRE_DEPOSIT_LOCK) return true;
  try {
    const raw = window.localStorage.getItem(DEPOSIT_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<StoredVerification>;
    return (
      typeof parsed.uid === 'string' &&
      parsed.uid.trim().length >= 4 &&
      typeof parsed.amount === 'number' &&
      parsed.amount >= MIN_DEPOSIT_BALANCE &&
      parsed.minBalance === MIN_DEPOSIT_BALANCE
    );
  } catch {
    return false;
  }
}

export default function App() {
  const fxRef = useRef<PortalFxHandle | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const verifyTimerRef = useRef<number | null>(null);

  const [isOpen, setIsOpen] = useState(true);
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => readStoredUnlock());
  const [isSyncing, setIsSyncing] = useState(false);
  const [needsManualVerify, setNeedsManualVerify] = useState(false);
  const [lockError, setLockError] = useState<string | null>(null);
  const [isCharging, setIsCharging] = useState(false);
  const [chargingAccent, setChargingAccent] = useState<SignalResult['sureShot'] | null>(null);
  const [isRevealed, setIsRevealed] = useState(false);
  const [flashKey, setFlashKey] = useState(0);
  const [revealKey, setRevealKey] = useState(0);
  const [utcSeconds, setUtcSeconds] = useState<number>(() => new Date().getUTCSeconds());
  const [displayedPeriod, setDisplayedPeriod] = useState<string>(
    () => getSlotMeta(new Date()).fullPeriod
  );
  const [activeSignal, setActiveSignal] = useState<SignalResult | null>(null);

  // Live 30s period & countdown clock only; activeSignal never appears or changes without button click
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setUtcSeconds(now.getUTCSeconds());
      setDisplayedPeriod(getSlotMeta(now).fullPeriod);
    };

    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, []);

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
      let tampered = false;

      if (!isSafeTrustedSiteUrl(currentSrc)) {
        iframe.setAttribute('src', SITE_BACKGROUND_URL);
        tampered = true;
      }
      if (currentSandbox !== SAFE_IFRAME_SANDBOX) {
        iframe.setAttribute('sandbox', SAFE_IFRAME_SANDBOX);
        tampered = true;
      }

      if (tampered && REQUIRE_DEPOSIT_LOCK) {
        try {
          window.localStorage.removeItem(DEPOSIT_STORAGE_KEY);
        } catch {
          // ignore storage errors
        }
        setIsUnlocked(false);
        setActiveSignal(null);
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
    if (isCharging) return;
    const previewResult = getPeriodAndResult(new Date(), 0);
    setChargingAccent(previewResult.sureShot);
    setIsCharging(true);
    setIsRevealed(false);

    const completeReveal = () => {
      const now = new Date();
      const result = getPeriodAndResult(now, 0);
      setDisplayedPeriod(result.fullPeriod);
      setActiveSignal(result);
      setChargingAccent(null);
      setIsCharging(false);
      setIsRevealed(true);
      setRevealKey((k) => k + 1);
      setFlashKey((k) => k + 1);
    };

    if (fxRef.current) {
      fxRef.current.triggerDeepPortalReveal(
        stageRef.current,
        completeReveal,
        previewResult.sureShot
      );
    } else {
      completeReveal();
    }
  };

  const checkRealBalance = () => {
    if (isCharging || isSyncing) return;
    if (isUnlocked || !REQUIRE_DEPOSIT_LOCK) {
      triggerSignalReveal();
      return;
    }

    setIsSyncing(true);
    setLockError(null);

    if (verifyTimerRef.current !== null) {
      window.clearTimeout(verifyTimerRef.current);
    }

    const iframe = document.getElementById('siteBackground') as HTMLIFrameElement | null;
    let currentBalance = 0;
    let canReadIframeDom = false;

    try {
      const iframeDocument = iframe?.contentDocument || iframe?.contentWindow?.document;
      if (iframeDocument) {
        canReadIframeDom = true;
        const balanceElement = iframeDocument.querySelector('.balance, .amount, #balance');
        if (balanceElement) {
          const rawText = (balanceElement as HTMLElement).innerText || balanceElement.textContent || '0';
          currentBalance = parseFloat(rawText.replace(/[^0-9.]/g, '')) || 0;
        }
      }
    } catch {
      // Cross-origin iframe prevents direct DOM balance inspection
      canReadIframeDom = false;
      currentBalance = 0;
    }

    const delayMs = canReadIframeDom ? 3500 : 2800;

    verifyTimerRef.current = window.setTimeout(() => {
      setIsSyncing(false);

      if (canReadIframeDom && currentBalance >= MIN_DEPOSIT_BALANCE) {
        setIsUnlocked(true);
        setNeedsManualVerify(false);
        setLockError(null);
        triggerSignalReveal();
      } else {
        if (iframe && !isSafeTrustedSiteUrl(iframe.getAttribute('src') || '')) {
          iframe.setAttribute('src', SITE_BACKGROUND_URL);
        }
        setLockError(`SYSTEM LOCKED! MIN ${MIN_DEPOSIT_BALANCE}৳ DEPOSIT NEEDED`);
        setNeedsManualVerify(true);
      }
    }, delayMs);
  };

  const handleVerifyDeposit = (uid: string, amount: number) => {
    const cleanUid = uid.trim();
    if (!/^[A-Za-z0-9_-]{4,24}$/.test(cleanUid)) {
      setLockError('Enter registered UID (4+ chars)');
      return;
    }
    if (!Number.isFinite(amount) || amount < MIN_DEPOSIT_BALANCE) {
      setLockError(`SYSTEM LOCKED! MIN ${MIN_DEPOSIT_BALANCE}৳ NEEDED`);
      return;
    }

    const record: StoredVerification = {
      uid: cleanUid,
      amount,
      minBalance: MIN_DEPOSIT_BALANCE,
      verifiedAt: Date.now(),
    };
    try {
      window.localStorage.setItem(DEPOSIT_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // ignore storage errors
    }

    setLockError(null);
    setNeedsManualVerify(false);
    setIsUnlocked(true);
    triggerSignalReveal();
  };

  const handleOpenRegister = () => {
    const iframe = document.getElementById('siteBackground') as HTMLIFrameElement | null;
    if (iframe) {
      iframe.setAttribute('src', SITE_BACKGROUND_URL);
    }
    setLockError(`SYSTEM LOCKED! MIN ${MIN_DEPOSIT_BALANCE}৳ DEPOSIT NEEDED`);
    setNeedsManualVerify(true);
  };

  const handleClose = (wrapperEl: HTMLDivElement | null) => {
    if (wrapperEl && fxRef.current) {
      const r = wrapperEl.getBoundingClientRect();
      fxRef.current.triggerBurst(
        r.left + r.width / 2,
        r.top + r.height / 2,
        20,
        true,
        activeSignal?.sureShot ?? 'BIG'
      );
    }
    window.setTimeout(() => {
      setIsOpen(false);
    }, 220);
  };

  const handleReopen = (orbEl: HTMLButtonElement | null) => {
    if (orbEl && fxRef.current) {
      const r = orbEl.getBoundingClientRect();
      fxRef.current.triggerBurst(
        r.left + r.width / 2,
        r.top + r.height / 2,
        18,
        false,
        activeSignal?.sureShot ?? 'BIG'
      );
    }
    setIsOpen(true);
  };

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden">
      <BackgroundLayer />
      <PortalFxCanvas ref={fxRef} />

      {flashKey > 0 && (
        <div
          key={flashKey}
          id="flash"
          aria-hidden="true"
          className="flash-overlay fire fixed inset-0 z-[9998] pointer-events-none opacity-0"
        />
      )}

      <SignalHud
        isOpen={isOpen}
        isUnlocked={isUnlocked}
        isSyncing={isSyncing}
        needsManualVerify={needsManualVerify}
        lockError={lockError}
        isCharging={isCharging}
        isRevealed={isRevealed}
        revealKey={revealKey}
        displayedPeriod={displayedPeriod}
        activeSignal={activeSignal}
        chargingAccent={chargingAccent}
        utcSeconds={utcSeconds}
        stageRef={stageRef}
        onGenerate={checkRealBalance}
        onVerifyDeposit={handleVerifyDeposit}
        onOpenRegister={handleOpenRegister}
        onClose={handleClose}
      />

      <ReopenOrb
        visible={!isOpen}
        activeSignal={isUnlocked ? activeSignal : null}
        onReopen={handleReopen}
      />
    </main>
  );
}
