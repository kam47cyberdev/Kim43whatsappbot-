import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { FAQ_ITEMS } from '../data/botContent';

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="border-t border-[#182731] bg-[#0C131B]"
    >
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-10 px-6 py-16 lg:grid-cols-12 lg:gap-12 lg:py-20">
        <div className="lg:col-span-4">
          <h2
            id="faq-heading"
            className="text-2xl font-semibold tracking-tight text-[#EFF5F2]"
          >
            Common questions
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[#8BA0AB]">
            Quick answers before you link your device.
          </p>
        </div>

        <div className="divide-y divide-[#1D2F3B] border-y border-[#1D2F3B] lg:col-span-8">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            const panelId = `faq-panel-${idx}`;
            const buttonId = `faq-button-${idx}`;

            return (
              <div key={item.question}>
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 py-5 text-left text-[15px] font-medium text-[#EFF5F2] transition-colors hover:text-[#5EEFB0]"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-4 w-4 shrink-0 text-[#7E94A0] transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#2CE38E]' : ''
                      }`}
                    />
                  </button>
                </h3>
                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    className="animate-fade-up pb-5 pr-8 text-sm leading-relaxed text-[#9EB0B8]"
                  >
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
