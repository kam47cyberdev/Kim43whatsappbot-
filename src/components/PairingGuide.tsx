import { useState } from 'react';
import { PAIRING_STEPS, type PhonePlatform } from '../data/botContent';
import { PhoneStepMockup } from './PhoneStepMockup';

interface PairingGuideProps {
  code: string;
}

export function PairingGuide({ code }: PairingGuideProps) {
  const [platform, setPlatform] = useState<PhonePlatform>('android');
  return (
    <section
      id="how-it-works"
      aria-labelledby="guide-heading"
      className="mx-auto w-full max-w-6xl px-6 pb-16 pt-10 lg:pb-20"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-xl">
          <h2
            id="guide-heading"
            className="text-2xl font-semibold tracking-tight text-[#EFF5F2] sm:text-3xl"
          >
            How to enter the code on your phone
          </h2>
          <p className="mt-2.5 text-[15px] leading-relaxed text-[#9EB0B8]">
            Follow these four steps in WhatsApp while keeping the pairing code above in view.
          </p>
        </div>

        {/* Interactive Platform Segmented Switch */}
        <div
          role="group"
          aria-label="Phone platform"
          className="inline-flex shrink-0 self-start rounded-xl border border-[#1E313D] bg-[#0D1620] p-1 sm:self-auto"
        >
          <button
            type="button"
            onClick={() => setPlatform('android')}
            aria-pressed={platform === 'android'}
            className={`cursor-pointer whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all duration-150 ${
              platform === 'android'
                ? 'bg-[#172836] text-[#5EEFB0] shadow-[0_1px_2px_rgba(0,0,0,0.4)]'
                : 'text-[#8297A2] hover:text-[#EFF5F2]'
            }`}
          >
            Android
          </button>
          <button
            type="button"
            onClick={() => setPlatform('iphone')}
            aria-pressed={platform === 'iphone'}
            className={`cursor-pointer whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all duration-150 ${
              platform === 'iphone'
                ? 'bg-[#172836] text-[#5BE1F7] shadow-[0_1px_2px_rgba(0,0,0,0.4)]'
                : 'text-[#8297A2] hover:text-[#EFF5F2]'
            }`}
          >
            iPhone
          </button>
        </div>
      </div>

      <ol className="mt-12 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
        {PAIRING_STEPS.map((step) => (
          <li key={step.number} className="group flex flex-col">
            <div className="flex items-center justify-center rounded-2xl border border-[#1B2C37] bg-[#0C141D] px-6 py-7 transition-all duration-300 group-hover:border-[#2CE38E]/40 group-hover:bg-[#0F1B26] group-hover:shadow-[0_16px_40px_-24px_rgba(44,227,142,0.35)]">
              <PhoneStepMockup
                step={step.number}
                platform={platform}
                code={code}
              />
            </div>

            <div className="mt-5 flex flex-1 flex-col">
              <span className="font-mono text-xs font-medium text-[#2CE38E] tabular-nums">
                Step 0{step.number}
              </span>
              <h3 className="mt-2 text-[15px] font-semibold leading-snug text-[#EFF5F2]">
                {step.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#8BA0AB]">
                {step.detail}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
