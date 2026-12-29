export interface CountryOption {
  code: string;
  dial: string;
  label: string;
}

export interface BotFeature {
  index: string;
  title: string;
  description: string;
  capabilities: string[];
  image: string;
  alt: string;
}

export interface FaqEntry {
  question: string;
  answer: string;
}

export type PhonePlatform = 'android' | 'iphone';

export const BOT_AVATAR_URL = '/assets/aistudio/image_9cf972a8_364b3f89.jpg';

export const COUNTRY_OPTIONS: CountryOption[] = [
  { code: 'TZ', dial: '+255', label: 'Tanzania (+255)' },
  { code: 'KE', dial: '+254', label: 'Kenya (+254)' },
  { code: 'UG', dial: '+256', label: 'Uganda (+256)' },
  { code: 'DJ', dial: '+253', label: 'Djibouti (+253)' },
  { code: 'RW', dial: '+250', label: 'Rwanda (+250)' },
  { code: 'BI', dial: '+257', label: 'Burundi (+257)' },
  { code: 'SO', dial: '+252', label: 'Somalia (+252)' },
  { code: 'ET', dial: '+251', label: 'Ethiopia (+251)' },
  { code: 'SS', dial: '+211', label: 'South Sudan (+211)' },
  { code: 'NG', dial: '+234', label: 'Nigeria (+234)' },
  { code: 'ZA', dial: '+27', label: 'South Africa (+27)' },
  { code: 'US', dial: '+1', label: 'United States (+1)' },
  { code: 'GB', dial: '+44', label: 'United Kingdom (+44)' },
  { code: 'IN', dial: '+91', label: 'India (+91)' },
  { code: 'ID', dial: '+62', label: 'Indonesia (+62)' },
  { code: 'BR', dial: '+55', label: 'Brazil (+55)' },
  { code: 'DE', dial: '+49', label: 'Germany (+49)' },
  { code: 'FR', dial: '+33', label: 'France (+33)' },
  { code: 'AE', dial: '+971', label: 'UAE (+971)' },
  { code: 'AU', dial: '+61', label: 'Australia (+61)' },
  { code: 'JP', dial: '+81', label: 'Japan (+81)' },
];

export function normalizeE164Digits(dial: string, rawInput: string): string {
  const trimmed = rawInput.trim();
  const dialDigits = dial.replace(/\D/g, '');
  if (trimmed.startsWith('+')) {
    return trimmed.replace(/\D/g, '');
  }
  let localDigits = trimmed.replace(/\D/g, '');
  // If user pasted full number with country code already (e.g., 255712345678)
  if (localDigits.startsWith(dialDigits) && localDigits.length >= dialDigits.length + 7) {
    return localDigits;
  }
  // Strip common local trunk zero (e.g., TZ/KE/UG 0712 345 678 -> 712345678)
  localDigits = localDigits.replace(/^0+/, '');
  return `${dialDigits}${localDigits}`;
}

export const PAIRING_STEPS = [
  {
    number: 1,
    title: 'Open WhatsApp on your phone.',
    detail: 'Launch WhatsApp or WhatsApp Business using the account you want to connect.',
  },
  {
    number: 2,
    title: 'Go to Settings (or the 3-dots menu) > Linked Devices.',
    detail: 'On Android tap the top-right 3-dots menu. On iPhone tap Settings in the bottom bar.',
  },
  {
    number: 3,
    title: 'Tap Link a Device > Link with phone number instead.',
    detail: 'Choose the phone number option at the bottom of the scanner screen to skip your camera.',
  },
  {
    number: 4,
    title: 'Enter the 8-character code shown above.',
    detail: 'Type all eight letters and numbers exactly as displayed before the timer expires.',
  },
] as const;

export const BOT_FEATURES: BotFeature[] = [
  {
    index: '01.',
    title: '24/7 Gemini AI Replies',
    description:
      'Responds naturally to direct messages and questions around the clock, keeps thread context across follow-ups, and summarizes long voice notes or forwarded articles on demand.',
    capabilities: ['Context memory', 'Voice summaries', 'Multilingual'],
    image: '/src/assets/images/feature_ai_replies_1798460043083.jpg',
    alt: 'Minimalist matte ceramic speech-wave forms beside a deep emerald glass prism on pale stone',
  },
  {
    index: '02.',
    title: 'Instant Command Automation',
    description:
      'Run slash commands and keyword triggers straight from any chat to set reminders, pull quick lookups, draft structured replies, or fire scheduled announcements.',
    capabilities: ['Custom triggers', 'Scheduled sends', 'Webhooks'],
    image: '/src/assets/images/feature_command_automation_1798460042604.jpg',
    alt: 'Precision silver mechanical keycap row featuring one deep emerald aluminum trigger key on concrete',
  },
  {
    index: '03.',
    title: 'Group Management & Media Tools',
    description:
      'Greet new members automatically, filter spam links before they clutter the feed, turn images or short clips into stickers, and convert shared files without leaving the thread.',
    capabilities: ['Anti-spam rules', 'Sticker maker', 'Media tools'],
    image: '/src/assets/images/feature_group_media_1798460042947.jpg',
    alt: 'Layered frosted glass cards beside a dark slate hexagon tile and emerald ceramic ring on pale surface',
  },
];

export const FAQ_ITEMS: FaqEntry[] = [
  {
    question: 'How long does the 8-character pairing code stay valid?',
    answer:
      'Each code stays active for 2 minutes. If the timer runs out before you finish entering it on your phone, select Refresh code to generate a new 8-character pair.',
  },
  {
    question: 'Do I need to scan a QR code with a second screen?',
    answer:
      'No. Choosing "Link with phone number instead" inside WhatsApp lets you type the 8-character code directly on the same phone where you open this page.',
  },
  {
    question: 'How do I disconnect the bot later?',
    answer:
      'Open WhatsApp on your phone, go to Linked Devices, tap the paired session, and choose Log out. Your account disconnects immediately.',
  },
];

const PAIRING_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generatePairingCode(): string {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 8; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let code = '';
  for (let i = 0; i < 8; i += 1) {
    code += PAIRING_ALPHABET[bytes[i] % PAIRING_ALPHABET.length];
  }
  return code;
}

export function formatPhoneDisplay(dial: string, rawDigits: string): string {
  const clean = rawDigits.replace(/\D/g, '');
  if (!clean) return '';
  if (clean.length <= 3) return `${dial} ${clean}`;
  if (clean.length <= 6) return `${dial} ${clean.slice(0, 3)} ${clean.slice(3)}`;
  return `${dial} ${clean.slice(0, 3)} ${clean.slice(3, 6)} ${clean.slice(6, 12)}`;
}
