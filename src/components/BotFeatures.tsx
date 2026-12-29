import { useState } from 'react';
import { MessageSquare, Terminal, Users } from 'lucide-react';
import { BOT_FEATURES, type BotFeature } from '../data/botContent';

function FeatureImage({ feature, index }: { feature: BotFeature; index: number }) {
  const [failed, setFailed] = useState(false);

  const FallbackIcon = index === 0 ? MessageSquare : index === 1 ? Terminal : Users;

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#1E313D] bg-[#0C141D]">
      {failed ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#0F1B26] to-[#0A1219] p-6 text-[#2CE38E]">
          <FallbackIcon className="h-8 w-8 opacity-80" aria-hidden="true" />
          <span className="text-center text-xs font-medium text-[#9EB0B8]">
            {feature.title}
          </span>
        </div>
      ) : (
        <>
          <img
            src={feature.image}
            alt={feature.alt}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover brightness-90 contrast-105 transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090E14]/55 via-transparent to-transparent"
          />
        </>
      )}
    </div>
  );
}

export function BotFeatures() {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="bg-[#090E14]"
    >
      <div className="mx-auto w-full max-w-6xl px-6 pb-20 pt-8 lg:pb-24">
        <div className="max-w-2xl">
          <h2
            id="features-heading"
            className="text-2xl font-semibold tracking-tight text-[#EFF5F2] sm:text-3xl"
          >
            What your linked bot handles automatically
          </h2>
          <p className="mt-2.5 text-[15px] leading-relaxed text-[#9EB0B8]">
            Once paired, the same WhatsApp number gains round-the-clock reply intelligence, quick commands, and group utilities.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-3">
          {BOT_FEATURES.map((feature, idx) => (
            <article
              key={feature.title}
              className="group flex flex-col transition-transform duration-300 ease-out hover:-translate-y-1"
            >
              <FeatureImage feature={feature} index={idx} />

              <div className="mt-5 flex flex-1 flex-col">
                <h3 className="text-lg font-semibold tracking-tight text-[#EFF5F2]">
                  <span className="mr-1.5 font-mono text-sm font-medium text-[#2CE38E] tabular-nums">
                    {feature.index}
                  </span>
                  {feature.title}
                </h3>

                <p className="mt-2.5 flex-1 text-sm leading-relaxed text-[#9EB0B8]">
                  {feature.description}
                </p>

                <p className="mt-4 border-t border-[#1A2B36] pt-3.5 text-xs text-[#788E99]">
                  {feature.capabilities.join(' · ')}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
