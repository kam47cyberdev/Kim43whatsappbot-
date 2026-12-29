import { useEffect, useState, type RefObject } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Terminal,
  Users,
} from 'lucide-react';
import { COUNTRY_OPTIONS, normalizeE164Digits } from '../data/botContent';
import { BotAvatar } from './BotAvatar';

export type PairUiStatus = 'idle' | 'requesting' | 'pairing' | 'connected' | 'error';

interface PairingCardProps {
  code: string | null;
  generationKey: number;
  secondsLeft: number;
  phoneInputRef: RefObject<HTMLInputElement | null>;
  uiStatus: PairUiStatus;
  linkedPhoneMasked: string | null;
  errorMessage: string | null;
  messagesHandled: number;
  activeBotsCount: number;
  onRequestPair: (e164Digits: string, displayLabel: string) => void;
  onDisconnect: () => void;
  onPairAnother: () => void;
  onOpenCommands: () => void;
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function PairingCard({
  code,
  generationKey,
  secondsLeft,
  phoneInputRef,
  uiStatus,
  linkedPhoneMasked,
  errorMessage,
  messagesHandled,
  activeBotsCount,
  onRequestPair,
  onDisconnect,
  onPairAnother,
  onOpenCommands,
}: PairingCardProps) {
  const [dial, setDial] = useState(COUNTRY_OPTIONS[0].dial); // TZ +255 default
  const [phoneInput, setPhoneInput] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isRequesting = uiStatus === 'requesting';
  const isConnected = uiStatus === 'connected';
  const isPairing = uiStatus === 'pairing';
  const isExpired = isPairing && secondsLeft <= 0;
  const ttlProgress = isPairing ? Math.max(0, Math.min(100, (secondsLeft / 120) * 100)) : 0;

  const firstHalf = (code ?? '--------').slice(0, 4).split('');
  const secondHalf = (code ?? '--------').slice(4, 8).split('');

  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const digits = normalizeE164Digits(dial, phoneInput);
    if (!/^\d{9,15}$/.test(digits)) {
      setLocalError(
        'Enter a valid WhatsApp number (e.g., 712 345 678 with TZ +255, KE +254, or UG +256).',
      );
      phoneInputRef.current?.focus();
      return;
    }
    setLocalError(null);
    onRequestPair(digits, `+${digits}`);
  }

  function handleRefreshSameNumber() {
    const digits = normalizeE164Digits(dial, phoneInput);
    if (/^\d{9,15}$/.test(digits)) {
      setLocalError(null);
      onRequestPair(digits, `+${digits}`);
    } else {
      phoneInputRef.current?.focus();
    }
  }

  async function handleCopy() {
    if (!code || isExpired) return;
    const formatted = `${code.slice(0, 4)}-${code.slice(4, 8)}`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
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
      setCopied(true);
    }
  }

  return (
    <section
      id="pair-device"
      aria-label="Pair your WhatsApp device"
      className="animate-fade-up relative mx-auto w-full max-w-4xl scroll-mt-24 overflow-hidden rounded-2xl border border-[#1E313D] bg-[#0E1721]/92 p-6 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)] backdrop-blur-md sm:p-8 lg:p-10"
      style={{ animationDelay: '180ms' }}
    >
      {/* Top animated shimmer hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] overflow-hidden bg-[#1B2B36]"
      >
        <div
          className="animate-shimmer-line h-full w-1/2"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, #2CE38E 45%, #1AC6E8 65%, transparent 100%)',
          }}
        />
      </div>

      <div className="flex flex-col gap-7">
        {/* Bot Profile Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <BotAvatar size="md" alt="Linkway WhatsApp bot avatar" />
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-[#EFF5F2]">
                {isConnected ? 'WhatsApp bot connected' : 'Request a real pairing code'}
              </h2>
              <p className="text-xs text-[#8297A2]">
                Tanzania (+255) · Kenya (+254) · Uganda (+256) · Djibouti (+253) &amp; global
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-lg border border-[#1E313D] bg-[#0A1219] px-3 py-1.5 font-mono text-xs text-[#9EB0B8] tabular-nums">
            <Users className="h-3.5 w-3.5 text-[#2CE38E]" aria-hidden="true" />
            <span className="font-semibold text-[#EFF5F2]">{activeBotsCount}</span>
            <span>{activeBotsCount === 1 ? 'user' : 'users'} connected</span>
          </div>
        </div>

        {isConnected ? (
          <div className="rounded-xl border border-[#2CE38E]/40 bg-gradient-to-br from-[#0B1921] via-[#09141C] to-[#08131A] p-5 shadow-[0_14px_40px_-24px_rgba(44,227,142,0.45)] sm:p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-3.5">
                <CheckCircle2
                  className="mt-0.5 h-6 w-6 shrink-0 text-[#2CE38E]"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-mono text-[11px] font-semibold tracking-[0.16em] text-[#5EEFB0]">
                    CONNECTION SUCCESSFUL
                  </p>
                  <p className="mt-1 text-base font-semibold text-[#EFF5F2]">
                    Linked to {linkedPhoneMasked ?? 'your WhatsApp account'}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#9EB0B8]">
                    Your bot emblem welcome card and complete <span className="font-medium text-[#EFF5F2]">600-command directory</span> were sent directly to your WhatsApp self-chat. Send{' '}
                    <span className="font-mono text-[#5EEFB0]">.ping</span>,{' '}
                    <span className="font-mono text-[#5EEFB0]">.menu</span>,{' '}
                    <span className="font-mono text-[#5EEFB0]">.cat 1</span>,{' '}
                    <span className="font-mono text-[#5EEFB0]">.help .play</span>, or{' '}
                    <span className="font-mono text-[#5EEFB0]">.allcmds</span> anytime.
                  </p>
                  <p className="mt-2.5 font-mono text-xs text-[#7D95A1] tabular-nums">
                    Always-Online: On · Auto Double-Tick: On · Commands handled: {messagesHandled}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onPairAnother}
                  className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#25404E] bg-[#10202C] px-4 py-2.5 text-sm font-medium text-[#EFF5F2] transition-colors hover:border-[#1AC6E8]/60 hover:bg-[#142A39]"
                >
                  <Plus className="h-4 w-4 text-[#3AD4F0]" aria-hidden="true" />
                  Pair Another
                </button>

                <button
                  type="button"
                  onClick={onOpenCommands}
                  className="btn-brand-glow inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold text-[#061116]"
                >
                  <Terminal className="h-4 w-4" aria-hidden="true" />
                  All 600 Commands
                </button>

                <button
                  type="button"
                  onClick={onDisconnect}
                  className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#3B262B] bg-[#1D1216] px-4 py-2.5 text-sm font-medium text-[#FCA5A5] transition-colors hover:border-[#EF4444]/55 hover:bg-[#2A171C]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Disconnect
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Phone Number Form */}
            <form onSubmit={handleSubmit} noValidate>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
                <div className="flex flex-1 overflow-hidden rounded-xl border border-[#233745] bg-[#091017] transition-all focus-within:border-[#2CE38E]/70 focus-within:ring-2 focus-within:ring-[#2CE38E]/20">
                  <label htmlFor="country-code" className="sr-only">
                    Country code
                  </label>
                  <select
                    id="country-code"
                    value={dial}
                    onChange={(e) => {
                      setDial(e.target.value);
                      if (localError) setLocalError(null);
                    }}
                    disabled={isRequesting}
                    className="max-w-[148px] shrink-0 cursor-pointer border-r border-[#1F313D] bg-[#0B131C] py-3 pl-3 pr-2 font-mono text-sm text-[#EFF5F2] tabular-nums focus:outline-none disabled:opacity-60"
                  >
                    {COUNTRY_OPTIONS.map((country) => (
                      <option
                        key={`${country.code}-${country.dial}`}
                        value={country.dial}
                        className="bg-[#0B131C] text-[#EFF5F2]"
                      >
                        {country.code} {country.dial}
                      </option>
                    ))}
                  </select>
                  <label htmlFor="whatsapp-number" className="sr-only">
                    WhatsApp phone number
                  </label>
                  <input
                    ref={phoneInputRef}
                    id="whatsapp-number"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    disabled={isRequesting}
                    placeholder={dial === '+255' ? '0712 345 678' : dial === '+254' ? '0712 345 678' : '772 345 678'}
                    value={phoneInput}
                    onChange={(e) => {
                      setPhoneInput(e.target.value.replace(/[^\d\s()+-]/g, ''));
                      if (localError) setLocalError(null);
                    }}
                    className="min-w-0 flex-1 bg-transparent px-3.5 py-3 font-mono text-sm text-[#EFF5F2] placeholder:text-[#5B707B] tabular-nums focus:outline-none disabled:opacity-60"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isRequesting}
                  className="btn-brand-glow inline-flex min-h-[46px] shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-6 py-3 text-sm font-semibold text-[#061116] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2CE38E] disabled:cursor-wait disabled:opacity-80"
                >
                  {isRequesting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Connecting…
                    </>
                  ) : (
                    'Get pairing code'
                  )}
                </button>
              </div>

              {(localError || errorMessage) && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#5B2930] bg-[#1C1014] px-3.5 py-2.5 text-xs leading-relaxed text-[#FECACA]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" aria-hidden="true" />
                  <span>{localError ?? errorMessage}</span>
                </div>
              )}

              {!localError && !errorMessage && (
                <p className="mt-2.5 text-xs text-[#8297A2]">
                  {phoneInput.replace(/\D/g, '').length >= 6 ? (
                    <>
                      Will request code for{' '}
                      <span className="font-mono font-medium text-[#5EEFB0] tabular-nums">
                        +{normalizeE164Digits(dial, phoneInput)}
                      </span>{' '}
                      — double-check this matches your WhatsApp SIM number.
                    </>
                  ) : (
                    <>
                      Local zeros are stripped automatically (e.g.,{' '}
                      <span className="font-mono text-[#A6B9C2]">0712 345 678</span> with TZ{' '}
                      <span className="font-mono text-[#A6B9C2]">+255</span>). Uganda uses{' '}
                      <span className="font-mono text-[#A6B9C2]">+256</span>; Djibouti uses{' '}
                      <span className="font-mono text-[#A6B9C2]">+253</span>.
                    </>
                  )}
                </p>
              )}
            </form>

            {/* Hairline Divider */}
            <div className="h-px w-full bg-[#1C2C37]" aria-hidden="true" />

            {/* 8-Character Code Panel */}
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#9EB0B8]">
                  <span className="font-medium text-[#EFF5F2]">
                    {isPairing
                      ? `Live WhatsApp code for ${linkedPhoneMasked ?? 'your number'}`
                      : '8-character pairing code'}
                  </span>
                  {isPairing && (
                    <>
                      <span aria-hidden="true" className="text-[#475C66]">
                        ·
                      </span>
                      <span
                        className={`font-mono tabular-nums ${
                          isExpired ? 'font-medium text-[#FCA5A5]' : 'text-[#5CE7A8]'
                        }`}
                      >
                        {isExpired
                          ? 'Code expired'
                          : `Expires in ${formatCountdown(secondsLeft)}`}
                      </span>
                    </>
                  )}
                </div>

                {isPairing && (
                  <div className="mt-2.5 h-1 w-full max-w-xs overflow-hidden rounded-full bg-[#192731]">
                    <div
                      className="h-full rounded-full transition-all duration-700 ease-linear"
                      style={{
                        width: `${ttlProgress}%`,
                        background: isExpired
                          ? '#EF4444'
                          : 'linear-gradient(90deg, #2CE38E 0%, #1AC6E8 100%)',
                      }}
                    />
                  </div>
                )}

                <div
                  key={generationKey}
                  aria-live="polite"
                  aria-label={
                    code
                      ? `Pairing code ${code.slice(0, 4)} dash ${code.slice(4, 8)}`
                      : 'Enter your phone number to request a pairing code'
                  }
                  className={`mt-4 flex flex-wrap items-center gap-2 transition-opacity duration-200 sm:gap-2.5 ${
                    !code || isExpired ? 'opacity-40' : 'opacity-100'
                  }`}
                >
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    {firstHalf.map((char, idx) => (
                      <span
                        key={`a-${idx}`}
                        style={{ animationDelay: `${idx * 40}ms` }}
                        className="animate-tile-pop flex h-12 w-10 items-center justify-center rounded-xl border border-[#233945] bg-[#0A1219] font-mono text-xl font-semibold text-[#5EEFB0] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] tabular-nums sm:h-14 sm:w-12 sm:text-2xl"
                      >
                        {char}
                      </span>
                    ))}
                  </div>

                  <span
                    aria-hidden="true"
                    className="px-0.5 font-mono text-lg font-medium text-[#546B76] sm:px-1"
                  >
                    –
                  </span>

                  <div className="flex items-center gap-1.5 sm:gap-2">
                    {secondHalf.map((char, idx) => (
                      <span
                        key={`b-${idx}`}
                        style={{ animationDelay: `${(idx + 4) * 40}ms` }}
                        className="animate-tile-pop flex h-12 w-10 items-center justify-center rounded-xl border border-[#233945] bg-[#0A1219] font-mono text-xl font-semibold text-[#3AD4F0] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] tabular-nums sm:h-14 sm:w-12 sm:text-2xl"
                      >
                        {char}
                      </span>
                    ))}
                  </div>
                </div>

                {isPairing && !isExpired && (
                  <p className="mt-3 text-xs text-[#8BA0AB]">
                    Enter this code in WhatsApp &gt; Linked Devices &gt; Link with phone number instead. This card updates automatically once linked.
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!code || isExpired}
                  className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#253A47] bg-[#13202B] px-4 py-2.5 text-sm font-medium text-[#EFF5F2] transition-all duration-150 hover:border-[#2CE38E]/50 hover:bg-[#172836] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-[#2CE38E]" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 text-[#9EB0B8]" aria-hidden="true" />
                      Copy code
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleRefreshSameNumber}
                  disabled={isRequesting}
                  className="group inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#9EB0B8] transition-colors duration-150 hover:bg-[#15222E] hover:text-[#EFF5F2] disabled:opacity-45"
                >
                  <RefreshCw
                    className="h-4 w-4 transition-transform duration-300 group-hover:rotate-90"
                    aria-hidden="true"
                  />
                  Refresh
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
