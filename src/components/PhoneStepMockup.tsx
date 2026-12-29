import {
  ChevronRight,
  KeyRound,
  Link2,
  MoreVertical,
  Search,
  Settings,
  Smartphone,
} from 'lucide-react';
import { BOT_AVATAR_URL, type PhonePlatform } from '../data/botContent';

interface PhoneStepMockupProps {
  step: 1 | 2 | 3 | 4;
  platform: PhonePlatform;
  code: string;
}

export function PhoneStepMockup({ step, platform, code }: PhoneStepMockupProps) {
  return (
    <div
      aria-hidden="true"
      className="mx-auto flex h-[212px] w-[148px] flex-col rounded-[22px] border border-[#243947] bg-[#070C12] p-[5px] shadow-[0_14px_30px_-14px_rgba(0,0,0,0.85)] transition-transform duration-300 ease-out group-hover:-translate-y-1.5"
    >
      <div className="relative flex h-full w-full flex-col overflow-hidden rounded-[17px] bg-[#0D161F]">
        {/* Top Status Bar */}
        <div className="flex h-4 shrink-0 items-center justify-between px-3 pt-1">
          <span className="font-mono text-[7px] font-medium text-[#8BA0AB] tabular-nums">
            9:41
          </span>
          <div className="h-1 w-8 rounded-full bg-[#243542]" />
          <div className="h-1.5 w-3 rounded-[2px] bg-[#2CE38E]/55" />
        </div>

        <div className="flex flex-1 flex-col px-2.5 pb-2.5 pt-2">
          {step === 1 && <StepOneScreen />}
          {step === 2 && <StepTwoScreen platform={platform} />}
          {step === 3 && <StepThreeScreen />}
          {step === 4 && <StepFourScreen code={code} />}
        </div>

        {/* Bottom Home Bar */}
        <div className="flex h-2.5 shrink-0 items-center justify-center pb-1">
          <div className="h-[2.5px] w-10 rounded-full bg-[#293B47]" />
        </div>
      </div>
    </div>
  );
}

function StepOneScreen() {
  return (
    <div className="flex flex-1 flex-col justify-between pt-2">
      <div className="grid grid-cols-3 gap-2.5 px-1">
        <div className="h-7 w-7 rounded-lg bg-[#1A2833]" />
        <div className="h-7 w-7 rounded-lg bg-[#15222C]" />
        <div className="h-7 w-7 rounded-lg bg-[#1A2833]" />
        <div className="h-7 w-7 rounded-lg bg-[#15222C]" />

        {/* Highlighted WhatsApp / Bot App Tile */}
        <div className="relative flex flex-col items-center">
          <div className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-lg bg-[#090E14] ring-2 ring-[#2CE38E]/75 ring-offset-2 ring-offset-[#0D161F]">
            <img
              src={BOT_AVATAR_URL}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full scale-[1.2] object-cover"
            />
          </div>
          <span className="mt-1 text-[6.5px] font-semibold leading-none text-[#4FF2A8]">
            WhatsApp
          </span>
        </div>

        <div className="h-7 w-7 rounded-lg bg-[#1A2833]" />
        <div className="h-7 w-7 rounded-lg bg-[#1A2833]" />
        <div className="h-7 w-7 rounded-lg bg-[#15222C]" />
        <div className="h-7 w-7 rounded-lg bg-[#1A2833]" />
      </div>

      {/* Subtle Dock */}
      <div className="flex items-center justify-around rounded-xl bg-[#131F2A] px-2 py-2">
        <div className="h-4.5 w-4.5 rounded-md bg-[#223340]" />
        <div className="h-4.5 w-4.5 rounded-md bg-[#223340]" />
        <div className="h-4.5 w-4.5 rounded-md bg-[#223340]" />
      </div>
    </div>
  );
}

function StepTwoScreen({ platform }: { platform: PhonePlatform }) {
  if (platform === 'iphone') {
    return (
      <div className="flex flex-1 flex-col justify-between">
        <div>
          <p className="px-0.5 text-[10px] font-bold text-[#EFF5F2]">Settings</p>
          <div className="mt-2 flex items-center gap-2 rounded-lg border border-[#1E313D] bg-[#101B25] px-2 py-1.5">
            <img
              src={BOT_AVATAR_URL}
              alt=""
              referrerPolicy="no-referrer"
              className="h-5 w-5 rounded-full object-cover ring-1 ring-[#2CE38E]/40"
            />
            <div className="flex-1 space-y-1">
              <div className="h-1.5 w-12 rounded bg-[#3B525E]" />
              <div className="h-1 w-8 rounded bg-[#233642]" />
            </div>
          </div>

          <div className="mt-2.5 space-y-1">
            <div className="flex items-center justify-between rounded-md px-1.5 py-1 text-[7px] text-[#7D929D]">
              <span>Starred</span>
              <ChevronRight className="h-2.5 w-2.5 opacity-50" />
            </div>
            <div className="flex items-center justify-between rounded-md bg-[#2CE38E]/15 px-1.5 py-1.5 text-[7.5px] font-semibold text-[#5EEFB0] ring-1 ring-[#2CE38E]/50">
              <span className="flex items-center gap-1">
                <Link2 className="h-2.5 w-2.5" />
                Linked Devices
              </span>
              <ChevronRight className="h-2.5 w-2.5" />
            </div>
            <div className="flex items-center justify-between rounded-md px-1.5 py-1 text-[7px] text-[#7D929D]">
              <span>Account</span>
              <ChevronRight className="h-2.5 w-2.5 opacity-50" />
            </div>
          </div>
        </div>

        {/* Bottom Tab Bar */}
        <div className="flex items-center justify-around border-t border-[#1C2C37] pt-1.5">
          <div className="h-2 w-2 rounded-sm bg-[#2C404D]" />
          <div className="h-2 w-2 rounded-sm bg-[#2C404D]" />
          <div className="h-2 w-2 rounded-sm bg-[#2C404D]" />
          <div className="flex items-center justify-center rounded bg-[#2CE38E]/20 p-0.5 text-[#5EEFB0]">
            <Settings className="h-2.5 w-2.5" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex flex-1 flex-col">
      <div className="flex items-center justify-between border-b border-[#1C2C37] pb-1.5">
        <span className="text-[10px] font-bold text-[#4FF2A8]">WhatsApp</span>
        <div className="flex items-center gap-1 text-[#8297A2]">
          <Search className="h-2.5 w-2.5" />
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#2CE38E]/15 text-[#5EEFB0] ring-1 ring-[#2CE38E]/55">
            <MoreVertical className="h-2.5 w-2.5" />
          </span>
        </div>
      </div>

      {/* Dimmed background chats */}
      <div className="mt-2.5 space-y-2.5 opacity-45">
        {[0, 1, 2].map((item) => (
          <div key={item} className="flex items-center gap-1.5">
            <div className="h-5 w-5 rounded-full bg-[#1E2E3A]" />
            <div className="flex-1 space-y-1">
              <div className="h-1.5 w-11 rounded bg-[#2D4350]" />
              <div className="h-1 w-16 rounded bg-[#1E2E3A]" />
            </div>
          </div>
        ))}
      </div>

      {/* Popover Menu */}
      <div className="absolute right-0 top-5 w-[86px] rounded-lg border border-[#243B49] bg-[#101C26] p-1 shadow-[0_10px_24px_-4px_rgba(0,0,0,0.75)]">
        <div className="rounded px-1.5 py-1 text-[6.5px] text-[#90A4AE]">New group</div>
        <div className="rounded bg-[#2CE38E]/18 px-1.5 py-1 text-[6.5px] font-semibold text-[#5EEFB0]">
          Linked devices
        </div>
        <div className="rounded px-1.5 py-1 text-[6.5px] text-[#90A4AE]">Starred</div>
        <div className="rounded px-1.5 py-1 text-[6.5px] text-[#90A4AE]">Settings</div>
      </div>
    </div>
  );
}

function StepThreeScreen() {
  return (
    <div className="flex flex-1 flex-col justify-between">
      <div className="flex flex-col items-center pt-1 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2CE38E]/12 text-[#3AD4F0] ring-1 ring-[#1AC6E8]/30">
          <Smartphone className="h-5 w-5" />
        </div>
        <p className="mt-2 text-[8.5px] font-semibold text-[#EFF5F2]">
          Use WhatsApp on other devices
        </p>
        <div
          className="mt-2.5 w-full rounded-md py-1.5 text-[7.5px] font-semibold text-[#061116]"
          style={{ backgroundImage: 'linear-gradient(120deg, #2CE38E, #1AC6E8)' }}
        >
          Link a Device
        </div>
      </div>

      <div className="border-t border-[#1C2C37] pt-2">
        <div className="flex items-center justify-center gap-1 rounded-md bg-[#1AC6E8]/15 px-1.5 py-1.5 text-center text-[6.5px] font-semibold leading-tight text-[#5BE1F7] ring-1 ring-[#1AC6E8]/50">
          <KeyRound className="h-2.5 w-2.5 shrink-0" />
          <span>Link with phone number</span>
        </div>
      </div>
    </div>
  );
}

function StepFourScreen({ code }: { code: string }) {
  const firstFour = code.slice(0, 4).split('');
  const lastFour = code.slice(4, 8).split('');

  return (
    <div className="flex flex-1 flex-col justify-between pt-1.5 text-center">
      <div>
        <p className="text-[8.5px] font-semibold text-[#EFF5F2]">Enter code to link</p>
        <p className="mt-1 text-[6.5px] leading-snug text-[#8297A2]">
          Type the 8-character code shown above.
        </p>

        <div className="mt-3.5 space-y-1.5">
          <div className="grid grid-cols-4 gap-1">
            {firstFour.map((char, idx) => (
              <span
                key={`s4a-${idx}`}
                className="flex h-7 items-center justify-center rounded-md border border-[#2CE38E]/50 bg-[#2CE38E]/12 font-mono text-[10px] font-semibold text-[#5EEFB0] tabular-nums"
              >
                {char}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-1">
            {lastFour.map((char, idx) => (
              <span
                key={`s4b-${idx}`}
                className="flex h-7 items-center justify-center rounded-md border border-[#1AC6E8]/50 bg-[#1AC6E8]/12 font-mono text-[10px] font-semibold text-[#5BE1F7] tabular-nums"
              >
                {char}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Subtle Keypad Hint */}
      <div className="grid grid-cols-5 gap-1 pt-2 opacity-60">
        {Array.from({ length: 10 }).map((_, idx) => (
          <div key={idx} className="h-2.5 rounded-[2px] bg-[#1B2B36]" />
        ))}
      </div>
    </div>
  );
}
