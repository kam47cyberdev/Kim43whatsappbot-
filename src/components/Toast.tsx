import { useEffect } from 'react';
import { Check, X } from 'lucide-react';

interface ToastProps {
  message: string | null;
  onDismiss: () => void;
}

export function Toast({ message, onDismiss }: ToastProps) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onDismiss, 2400);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss]);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-toast-in fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-[#2CE38E]/35 bg-[#0F1B26]/95 px-4 py-3 text-sm font-medium text-[#EFF5F2] shadow-[0_16px_40px_-10px_rgba(0,0,0,0.75)] backdrop-blur-md"
    >
      <span
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[#061116]"
        style={{ backgroundImage: 'linear-gradient(120deg, #2CE38E, #1AC6E8)' }}
      >
        <Check className="h-3 w-3" strokeWidth={2.75} aria-hidden="true" />
      </span>
      <span className="truncate">{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-1 shrink-0 cursor-pointer rounded p-0.5 text-[#8297A2] transition-colors hover:text-[#EFF5F2]"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
