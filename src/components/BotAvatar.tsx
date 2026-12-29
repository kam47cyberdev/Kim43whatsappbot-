import { useState } from 'react';
import { Bot } from 'lucide-react';
import { BOT_AVATAR_URL } from '../data/botContent';

interface BotAvatarProps {
  size?: 'xs' | 'sm' | 'md' | 'hero';
  alt?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BotAvatarProps['size']>, string> = {
  xs: 'h-6 w-6',
  sm: 'h-8 w-8',
  md: 'h-11 w-11',
  hero: 'h-28 w-28 sm:h-32 sm:w-32',
};

export function BotAvatar({
  size = 'sm',
  alt = 'Linkway bot profile picture',
  className = '',
}: BotAvatarProps) {
  const [failed, setFailed] = useState(false);

  if (size === 'hero') {
    return (
      <div className={`relative mx-auto flex items-center justify-center ${className}`}>
        {/* Ambient breathing emerald-cyan halo */}
        <div
          aria-hidden="true"
          className="animate-aura-pulse pointer-events-none absolute -inset-7 rounded-full blur-2xl"
          style={{
            background:
              'radial-gradient(circle, rgba(44,227,142,0.34) 0%, rgba(26,198,232,0.22) 48%, transparent 74%)',
          }}
        />

        {/* Orbiting gradient rim ring */}
        <div
          aria-hidden="true"
          className="animate-ring-spin absolute -inset-[3px] rounded-full p-[2px]"
          style={{
            background:
              'conic-gradient(from 0deg, #2CE38E 0deg, #1AC6E8 120deg, rgba(26,198,232,0.12) 210deg, rgba(44,227,142,0.08) 295deg, #2CE38E 360deg)',
          }}
        >
          <div className="h-full w-full rounded-full bg-[#090E14]" />
        </div>

        {/* Floating circular bot profile picture */}
        <div className="animate-float-slow relative overflow-hidden rounded-full bg-[#090E14] shadow-[0_14px_38px_-10px_rgba(26,198,232,0.45)]">
          {failed ? (
            <div
              className={`${SIZE_CLASSES.hero} flex items-center justify-center bg-[#0D1620] text-[#2CE38E]`}
            >
              <Bot className="h-12 w-12" aria-hidden="true" />
            </div>
          ) : (
            <img
              src={BOT_AVATAR_URL}
              alt={alt}
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
              className={`${SIZE_CLASSES.hero} scale-[1.12] object-cover`}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <span
      className={`relative inline-flex shrink-0 overflow-hidden rounded-full bg-[#090E14] ring-1 ring-[#2CE38E]/35 ${SIZE_CLASSES[size]} ${className}`}
    >
      {failed ? (
        <span className="flex h-full w-full items-center justify-center text-[#2CE38E]">
          <Bot className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      ) : (
        <img
          src={BOT_AVATAR_URL}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full scale-[1.2] object-cover"
        />
      )}
    </span>
  );
}
