import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Check, Copy, Terminal } from 'lucide-react';
import { BotAvatar } from './components/BotAvatar';
import { BotFeatures } from './components/BotFeatures';
import { CommandDirectory } from './components/CommandDirectory';
import { FaqSection } from './components/FaqSection';
import { PairingCard, type PairUiStatus } from './components/PairingCard';
import { PairingGuide } from './components/PairingGuide';
import { Toast } from './components/Toast';
import { TOTAL_COMMANDS_COUNT } from './data/commands';

type ActiveView = 'pair' | 'guide' | 'commands' | 'features';

const LOCAL_SESSION_KEY = 'linkway_my_session_id';

function readStoredSessionId(): string | null {
  try {
    return window.localStorage.getItem(LOCAL_SESSION_KEY);
  } catch {
    return null;
  }
}

function writeStoredSessionId(id: string | null) {
  try {
    if (id) {
      window.localStorage.setItem(LOCAL_SESSION_KEY, id);
    } else {
      window.localStorage.removeItem(LOCAL_SESSION_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('pair');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [generationKey, setGenerationKey] = useState<number>(0);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [uiStatus, setUiStatus] = useState<PairUiStatus>('idle');
  const [linkedPhoneMasked, setLinkedPhoneMasked] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [messagesHandled, setMessagesHandled] = useState<number>(0);
  const [activeBotsCount, setActiveBotsCount] = useState<number>(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [miniCopied, setMiniCopied] = useState<boolean>(false);
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const phoneInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  // Load ONLY this browser's own saved session (never exposes another user's session!)
  useEffect(() => {
    let cancelled = false;

    const loadSummary = async () => {
      try {
        const res = await fetch('/api/pair/summary');
        if (!res.ok) return;
        const data = (await res.json()) as { activeSessions?: number };
        if (!cancelled && typeof data.activeSessions === 'number') {
          setActiveBotsCount(data.activeSessions);
        }
      } catch {
        // Ignore transient network error
      }
    };

    const loadOwnSession = async () => {
      const savedId = readStoredSessionId();
      if (!savedId) return;
      try {
        const res = await fetch(`/api/pair/status/${encodeURIComponent(savedId)}`);
        if (!res.ok) {
          if (res.status === 404 || res.status === 400) {
            writeStoredSessionId(null);
          }
          return;
        }
        const data = (await res.json()) as {
          sessionId?: string;
          status?: string;
          phoneMasked?: string;
          pairingCode?: string | null;
          expiresAt?: number;
          messagesHandled?: number;
        };
        if (cancelled || !data.sessionId) return;

        if (data.status === 'connected') {
          setSessionId(data.sessionId);
          setUiStatus('connected');
          if (data.phoneMasked) setLinkedPhoneMasked(data.phoneMasked);
          if (typeof data.messagesHandled === 'number') {
            setMessagesHandled(data.messagesHandled);
          }
        } else if (data.status === 'pairing' && data.pairingCode && data.expiresAt && data.expiresAt > Date.now()) {
          setSessionId(data.sessionId);
          setPairingCode(data.pairingCode);
          setExpiresAt(data.expiresAt);
          setUiStatus('pairing');
          if (data.phoneMasked) setLinkedPhoneMasked(data.phoneMasked);
        } else {
          writeStoredSessionId(null);
        }
      } catch {
        // Keep form open for new users
      }
    };

    void loadSummary();
    void loadOwnSession();
    const summaryTimer = window.setInterval(() => void loadSummary(), 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(summaryTimer);
    };
  }, []);

  // Countdown tick synced to server-issued expiry timestamp
  useEffect(() => {
    if (!expiresAt || uiStatus !== 'pairing') return;
    const targetExpiresAt = expiresAt;
    function tick() {
      const remaining = Math.max(0, Math.ceil((targetExpiresAt - Date.now()) / 1000));
      setSecondsLeft(remaining);
    }
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt, uiStatus]);

  // Poll live WhatsApp session status from Express/Baileys backend
  useEffect(() => {
    if (!sessionId || (uiStatus !== 'pairing' && uiStatus !== 'connected')) return;
    let cancelled = false;

    const poll = async () => {
      try {
        const res = await fetch(`/api/pair/status/${encodeURIComponent(sessionId)}`);
        if (!res.ok) {
          if (res.status === 404 && !cancelled && uiStatus === 'connected') {
            setUiStatus('idle');
            setSessionId(null);
            setPairingCode(null);
          }
          return;
        }
        const data = (await res.json()) as {
          status?: string;
          phoneMasked?: string;
          messagesHandled?: number;
          lastError?: string | null;
        };
        if (cancelled) return;

        if (typeof data.messagesHandled === 'number') {
          setMessagesHandled(data.messagesHandled);
        }
        if (data.phoneMasked) {
          setLinkedPhoneMasked(data.phoneMasked);
        }

        if (data.status === 'connected' && uiStatus !== 'connected') {
          setUiStatus('connected');
          setPairingCode(null);
          setExpiresAt(null);
          setErrorMessage(null);
          showToast('WhatsApp account linked successfully!');
        } else if (data.status === 'error') {
          setUiStatus('error');
          setErrorMessage(data.lastError ?? 'WhatsApp connection ended before pairing finished.');
        } else if (data.status === 'closed' && uiStatus === 'connected') {
          setUiStatus('idle');
          setSessionId(null);
          setPairingCode(null);
          showToast('WhatsApp session disconnected.');
        }
      } catch {
        // Ignore transient network poll hiccups
      }
    };

    const interval = window.setInterval(poll, 2500);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [sessionId, uiStatus, showToast]);

  // Scroll-linked emerald-cyan progress indicator
  useEffect(() => {
    let raf = 0;
    function updateProgress() {
      const scrollTop = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
      setScrollProgress(pct);
    }
    function handleScroll() {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(updateProgress);
    }
    updateProgress();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [activeView]);

  function navigateTo(view: ActiveView) {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleRequestPair(e164Digits: string, displayLabel: string) {
    setUiStatus('requesting');
    setErrorMessage(null);
    setPairingCode(null);
    setLinkedPhoneMasked(displayLabel);
    setMessagesHandled(0);

    try {
      const res = await fetch('/api/pair/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: e164Digits,
          sessionId: sessionId ?? undefined,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        sessionId?: string;
        pairingCode?: string;
        expiresAt?: number;
        phoneMasked?: string;
        error?: string;
      };

      if (!res.ok || !data.pairingCode || !data.sessionId) {
        setUiStatus('error');
        setErrorMessage(
          data.error ??
            'Could not obtain a pairing code from WhatsApp. Please verify the number and try again.',
        );
        return;
      }

      setSessionId(data.sessionId);
      writeStoredSessionId(data.sessionId);
      setPairingCode(data.pairingCode);
      setExpiresAt(data.expiresAt ?? Date.now() + 120_000);
      setSecondsLeft(120);
      setLinkedPhoneMasked(data.phoneMasked ?? displayLabel);
      setGenerationKey((k) => k + 1);
      setUiStatus('pairing');
      showToast('Real WhatsApp pairing code issued');
    } catch {
      setUiStatus('error');
      setErrorMessage(
        'Pairing backend is unreachable. Make sure the Node server (server.ts) is running with outbound WhatsApp access.',
      );
    }
  }

  function handlePairAnother() {
    // Keep the previously linked bot running on the server; simply open a fresh form in this browser!
    writeStoredSessionId(null);
    setSessionId(null);
    setPairingCode(null);
    setExpiresAt(null);
    setSecondsLeft(0);
    setMessagesHandled(0);
    setLinkedPhoneMasked(null);
    setErrorMessage(null);
    setUiStatus('idle');
    window.setTimeout(() => {
      phoneInputRef.current?.focus({ preventScroll: true });
    }, 100);
  }

  async function handleDisconnect() {
    if (sessionId) {
      try {
        await fetch(`/api/pair/logout/${encodeURIComponent(sessionId)}`, {
          method: 'POST',
        });
      } catch {
        // Proceed with local state cleanup
      }
    }
    writeStoredSessionId(null);
    setSessionId(null);
    setPairingCode(null);
    setExpiresAt(null);
    setSecondsLeft(0);
    setMessagesHandled(0);
    setLinkedPhoneMasked(null);
    setUiStatus('idle');
    setErrorMessage(null);
    showToast('Disconnected from WhatsApp');
  }

  async function handleCopyMiniCode() {
    if (!pairingCode || secondsLeft <= 0) return;
    const formatted = `${pairingCode.slice(0, 4)}-${pairingCode.slice(4, 8)}`;
    try {
      await navigator.clipboard.writeText(formatted);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = formatted;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setMiniCopied(true);
    showToast(`Copied code ${formatted}`);
    window.setTimeout(() => setMiniCopied(false), 1800);
  }

  function handleFocusPairing() {
    setActiveView('pair');
    if (uiStatus === 'connected') {
      handlePairAnother();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => {
      phoneInputRef.current?.focus({ preventScroll: true });
    }, 220);
  }

  const navItems: { id: ActiveView; label: string }[] = [
    { id: 'pair', label: 'Pair' },
    { id: 'guide', label: 'How to Pair' },
    { id: 'features', label: 'Features' },
    { id: 'commands', label: 'Commands' },
  ];

  const isExpired = uiStatus === 'pairing' && secondsLeft <= 0;
  const guidePreviewCode = pairingCode ?? 'XXXXYYYY';

  return (
    <div className="flex min-h-screen flex-col bg-[#090E14] text-[#EFF5F2]">
      {/* Top Creator Caption */}
      <div className="border-b border-[#14232E] bg-[#060B10] px-4 py-2 text-center">
        <p className="font-mono text-[11px] font-semibold tracking-[0.22em] text-brand-gradient">
          CREATED BY KIM 43
        </p>
      </div>

      {/* Sticky Top Bar Contract: Brand — 4 nav links — 1 primary CTA */}
      <header className="sticky top-0 z-30 border-b border-[#182731] bg-[#090E14]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
          <button
            type="button"
            onClick={() => navigateTo('pair')}
            className="inline-flex shrink-0 cursor-pointer items-center gap-2.5 whitespace-nowrap text-lg font-bold tracking-tight text-[#EFF5F2]"
          >
            <BotAvatar size="sm" alt="Linkway logo" />
            <span>Linkway</span>
          </button>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-7 text-sm font-medium md:flex"
          >
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative shrink-0 cursor-pointer whitespace-nowrap py-1 transition-colors ${
                    isActive
                      ? 'text-[#5EEFB0]'
                      : 'text-[#9EB0B8] hover:text-[#EFF5F2]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[19px] h-[2px] rounded-full"
                      style={{
                        backgroundImage: 'linear-gradient(90deg, #2CE38E, #1AC6E8)',
                      }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={handleFocusPairing}
              className="btn-brand-glow inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold text-[#061116] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2CE38E]"
            >
              Generate Code
            </button>
          </div>
        </div>

        {/* Scroll-linked emerald-cyan progress bar */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full overflow-hidden bg-transparent"
        >
          <div
            className="h-full origin-left"
            style={{
              width: `${scrollProgress}%`,
              backgroundImage: 'linear-gradient(90deg, #2CE38E 0%, #1AC6E8 100%)',
            }}
          />
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* 1. COMPACT FRONT VIEW: Emblem + Real Pairing Card + Commands & How to Pair buttons */}
        {activeView === 'pair' && (
          <section className="relative overflow-hidden">
            <div
              aria-hidden="true"
              className="bg-circuit-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_75%_65%_at_50%_22%,#000_35%,transparent_100%)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-0 h-[380px] w-[680px] -translate-x-1/2 rounded-full blur-3xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(44,227,142,0.12) 0%, rgba(26,198,232,0.08) 45%, transparent 72%)',
              }}
            />

            <div className="relative mx-auto flex w-full max-w-6xl flex-col items-center px-6 pb-16 pt-10 sm:pb-20 sm:pt-12">
              <div className="animate-fade-up mb-5 flex justify-center">
                <BotAvatar size="hero" alt="Linkway WhatsApp bot emblem" />
              </div>

              <div
                className="animate-fade-up mx-auto max-w-2xl text-center"
                style={{ animationDelay: '70ms' }}
              >
                <h1 className="text-[clamp(1.85rem,3.6vw,2.75rem)] font-bold leading-[1.14] tracking-[-0.025em] text-[#EFF5F2]">
                  Pair your WhatsApp bot with an{' '}
                  <span className="text-brand-gradient">8-character code</span>
                </h1>
                <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-[#9EB0B8]">
                  Enter your Tanzania, Kenya, Uganda, or international number to request a live code from WhatsApp.
                </p>
              </div>

              <div className="mt-8 w-full">
                <PairingCard
                  code={pairingCode}
                  generationKey={generationKey}
                  secondsLeft={secondsLeft}
                  phoneInputRef={phoneInputRef}
                  uiStatus={uiStatus}
                  linkedPhoneMasked={linkedPhoneMasked}
                  errorMessage={errorMessage}
                  messagesHandled={messagesHandled}
                  activeBotsCount={activeBotsCount}
                  onRequestPair={handleRequestPair}
                  onDisconnect={handleDisconnect}
                  onPairAnother={handlePairAnother}
                  onOpenCommands={() => navigateTo('commands')}
                />
              </div>

              {/* Action buttons directly on the short front page */}
              <div
                className="animate-fade-up mt-7 flex w-full max-w-4xl flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center"
                style={{ animationDelay: '240ms' }}
              >
                <button
                  type="button"
                  onClick={() => navigateTo('commands')}
                  className="group inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2.5 whitespace-nowrap rounded-xl border border-[#233946] bg-[#0E1721]/90 px-6 py-3 text-sm font-semibold text-[#EFF5F2] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#2CE38E]/55 hover:bg-[#13222F] hover:shadow-[0_12px_28px_-14px_rgba(44,227,142,0.45)] sm:max-w-[260px]"
                >
                  <Terminal
                    className="h-4 w-4 text-[#2CE38E] transition-transform duration-150 group-hover:scale-110"
                    aria-hidden="true"
                  />
                  <span>Commands</span>
                  <span className="font-mono text-xs font-medium text-[#7D95A1] tabular-nums">
                    ({TOTAL_COMMANDS_COUNT})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('guide')}
                  className="group inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2.5 whitespace-nowrap rounded-xl border border-[#233946] bg-[#0E1721]/90 px-6 py-3 text-sm font-semibold text-[#EFF5F2] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#1AC6E8]/55 hover:bg-[#13222F] hover:shadow-[0_12px_28px_-14px_rgba(26,198,232,0.45)] sm:max-w-[260px]"
                >
                  <BookOpen
                    className="h-4 w-4 text-[#3AD4F0] transition-transform duration-150 group-hover:scale-110"
                    aria-hidden="true"
                  />
                  <span>How to Pair</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* 2. HOW TO PAIR VIEW: Live active code bar + 4-step phone guide + FAQ */}
        {activeView === 'guide' && (
          <div className="animate-fade-up">
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 pt-8 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => navigateTo('pair')}
                className="inline-flex w-fit cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-2 py-1.5 text-sm font-medium text-[#9EB0B8] transition-colors hover:bg-[#13202B] hover:text-[#5EEFB0]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Pair
              </button>

              {pairingCode ? (
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#1E313D] bg-[#0E1721] px-4 py-2.5">
                  <span className="text-xs text-[#8BA0AB]">Active code:</span>
                  <span
                    className={`font-mono text-sm font-semibold tracking-wider tabular-nums ${
                      isExpired ? 'text-[#FCA5A5] opacity-60' : 'text-brand-gradient'
                    }`}
                  >
                    {pairingCode.slice(0, 4)} - {pairingCode.slice(4, 8)}
                  </span>
                  <span aria-hidden="true" className="text-[#2D4350]">
                    ·
                  </span>
                  <span className="font-mono text-xs text-[#7D95A1] tabular-nums">
                    {isExpired ? 'Expired' : formatCountdown(secondsLeft)}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyMiniCode}
                    disabled={isExpired}
                    aria-label="Copy active pairing code"
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[#243947] bg-[#0A1219] text-[#9EB0B8] transition-colors hover:border-[#2CE38E]/50 hover:text-[#EFF5F2] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {miniCopied ? (
                      <Check className="h-3.5 w-3.5 text-[#2CE38E]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleFocusPairing}
                  className="inline-flex w-fit cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[#233946] bg-[#0E1721] px-3.5 py-2 text-xs font-medium text-[#5EEFB0] transition-colors hover:border-[#2CE38E]/55"
                >
                  Request a pairing code first
                </button>
              )}
            </div>

            <PairingGuide code={guidePreviewCode} />
            <FaqSection />
          </div>
        )}

        {/* 3. FEATURES VIEW */}
        {activeView === 'features' && (
          <div className="animate-fade-up">
            <div className="mx-auto w-full max-w-6xl px-6 pt-8 pb-4">
              <button
                type="button"
                onClick={() => navigateTo('pair')}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-2 py-1.5 text-sm font-medium text-[#9EB0B8] transition-colors hover:bg-[#13202B] hover:text-[#5EEFB0]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Pair
              </button>
            </div>
            <BotFeatures />
          </div>
        )}

        {/* 4. COMMANDS VIEW: Full searchable 600-command directory */}
        {activeView === 'commands' && (
          <div className="animate-fade-up">
            <div className="mx-auto w-full max-w-6xl px-6 pt-8 pb-2">
              <button
                type="button"
                onClick={() => navigateTo('pair')}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-2 py-1.5 text-sm font-medium text-[#9EB0B8] transition-colors hover:bg-[#13202B] hover:text-[#5EEFB0]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Pair
              </button>
            </div>
            <CommandDirectory onNotify={showToast} />
          </div>
        )}
      </main>

      {/* Footer with bot avatar, pulsing server status indicator, quick links, and copyright */}
      <footer className="border-t border-[#182731] bg-[#090E14]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-5 px-6 py-7 md:flex-row md:items-center">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <button
              type="button"
              onClick={() => navigateTo('pair')}
              className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold tracking-tight text-[#EFF5F2]"
            >
              <BotAvatar size="xs" alt="Linkway icon" />
              <span>Linkway</span>
            </button>

            <span
              className="inline-flex items-center gap-2 font-mono text-xs text-[#9EB0B8] tabular-nums"
              aria-label={`System Online, ${TOTAL_COMMANDS_COUNT} Commands Loaded`}
            >
              <span className="relative flex h-2 w-2 items-center justify-center" aria-hidden="true">
                <span className="animate-status-ping absolute inline-flex h-full w-full rounded-full bg-[#2CE38E]" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#2CE38E]" />
              </span>
              <span className="text-[#5EEFB0]">
                System Online
              </span>
              <span aria-hidden="true" className="text-[#455A65]">
                •
              </span>
              <span>{TOTAL_COMMANDS_COUNT} Commands Loaded</span>
              <span aria-hidden="true" className="text-[#455A65]">
                •
              </span>
              <span>
                {activeBotsCount} {activeBotsCount === 1 ? 'User' : 'Users'} Connected
              </span>
            </span>
          </div>

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-6">
            <nav
              aria-label="Footer"
              className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#8BA0AB]"
            >
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`cursor-pointer whitespace-nowrap transition-colors hover:text-[#5EEFB0] ${
                    activeView === item.id ? 'text-[#5EEFB0]' : ''
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            <span className="whitespace-nowrap text-xs text-[#708590]">
              © 2026 Linkway
            </span>
          </div>
        </div>
      </footer>

      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
    </div>
  );
}
