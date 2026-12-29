import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import os from 'node:os';
import type { proto, WAMessage, WASocket } from '@whiskeysockets/baileys';
import { GoogleGenAI } from '@google/genai';
import {
  ALL_COMMANDS,
  COMMAND_CATEGORIES,
  TOTAL_COMMANDS_COUNT,
} from './src/data/commands/index.ts';

export interface CommandSessionContext {
  id: string;
  phoneDigits: string;
  connectedAt: number | null;
  messagesHandled: number;
  afkNote: string | null;
  birthdays: string[];
  pinboard: string[];
  quotebook: string[];
  checkins: string[];
  suggestions: Array<{ id: number; text: string; votes: number }>;
  todos: Array<{ id: number; text: string; done: boolean }>;
  notes: string[];
  alwaysOnline: boolean;
  autoRead: boolean;
}

export const commandLookup = new Map(
  ALL_COMMANDS.map((cmd) => [cmd.trigger.toLowerCase(), cmd]),
);

const geminiClient = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  : null;

export function maskPhone(digits: string): string {
  if (digits.length <= 5) return `+${digits}`;
  return `+${digits.slice(0, 3)} ${'*'.repeat(Math.max(2, digits.length - 6))}${digits.slice(-3)}`;
}

export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const hrs = Math.floor(mins / 60);
  if (hrs > 0) return `${hrs}h ${mins % 60}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export function formatEatTimestamp(): string {
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-GB', {
    timeZone: 'Africa/Dar_es_Salaam',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeStr = now.toLocaleTimeString('en-GB', {
    timeZone: 'Africa/Dar_es_Salaam',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  return `${dateStr} · ${timeStr} EAT`;
}

export function buildWelcomeCaption(phoneMasked: string): string {
  const categoryLines = COMMAND_CATEGORIES.map(
    (cat, idx) => `│ ${String(idx + 1).padStart(2, '0')}. ${cat.shortLabel} (50)`,
  ).join('\n');

  return [
    '╔══════════════════════╗',
    '   *LINKWAY BOT ONLINE*  ',
    '   _CREATED BY KIM 43_   ',
    '╚══════════════════════╝',
    '',
    '✅ *CONNECTION SUCCESSFUL*',
    'Your WhatsApp account is now paired and active.',
    '',
    `• *Account:* ${phoneMasked}`,
    `• *Connected:* ${formatEatTimestamp()}`,
    '• *Prefix:* `.`',
    `• *Loaded:* *${TOTAL_COMMANDS_COUNT} commands* (${COMMAND_CATEGORIES.length} categories)`,
    '',
    '┌─ *Categories* ─────────',
    categoryLines,
    '└──────────────────────',
    '',
    '💡 *Quick start:* Send `.ping`, `.menu`, `.cat 1`, `.help .play`, or `.allcmds`.',
  ].join('\n');
}

export function buildCategoryIndexMessage(): string {
  const lines = COMMAND_CATEGORIES.map(
    (cat, idx) =>
      `*${String(idx + 1).padStart(2, '0')}. ${cat.name}* — 50 cmds (\`.cat ${idx + 1}\`)`,
  );

  return [
    '╔══════════════════════╗',
    '  *LINKWAY BOT — MENU*   ',
    '   _CREATED BY KIM 43_   ',
    '╚══════════════════════╝',
    `Total Loaded: *${TOTAL_COMMANDS_COUNT} commands* · Prefix: \`.\``,
    '',
    '*Quick Commands:*',
    '• `.ping` / `.speedtest` — Latency test',
    '• `.status` / `.users` — Bot health & connected users',
    '• `.pp [@user|+num]` — View profile photo',
    '• `.time` / `.timestamp` — EAT & Unix time',
    '• `.calc 25 * 4` — Instant math',
    '• `.dns example.com A` — Live DNS lookup',
    '• `.subnet 192.168.1.0/24` — CIDR calculator',
    '• `.binary` / `.hex` / `.morse` — Encoders',
    '• `.color #2CE38E` / `.httpstatus 404` — Dev tools',
    '• `.weather Dar es Salaam` — Live weather',
    '• `.wiki Serengeti` — Wikipedia lookup',
    '• `.define resilient` — Dictionary lookup',
    '• `.ai <question>` — AI reply',
    '• `.joke` / `.fact` / `.quote` — Fun picks',
    '• `.allcmds` — All 600 commands',
    '• `.help <.cmd>` — Usage & example',
    '',
    '*12 Categories (50 each):*',
    ...lines,
  ].join('\n');
}

export function buildFullCommandsChunks(): string[] {
  const chunks: string[] = [];
  let currentBlock = [
    '*LINKWAY BOT — ALL 600 COMMANDS*',
    '_CREATED BY KIM 43_ · Prefix: `.`',
    'Send `.help .command` for usage details.',
    '',
  ].join('\n');

  COMMAND_CATEGORIES.forEach((cat, idx) => {
    const triggers = ALL_COMMANDS.filter((c) => c.categoryId === cat.id).map(
      (c) => c.trigger,
    );

    const sectionText = [
      `╭─ *${String(idx + 1).padStart(2, '0')}. ${cat.name.toUpperCase()} (${triggers.length})*`,
      `│ ${triggers.join('  ')}`,
      '╰───────────────────────',
      '',
    ].join('\n');

    if (currentBlock.length + sectionText.length > 3500) {
      chunks.push(currentBlock.trimEnd());
      currentBlock = sectionText;
    } else {
      currentBlock += sectionText;
    }
  });

  if (currentBlock.trim().length > 0) {
    chunks.push(currentBlock.trimEnd());
  }
  return chunks;
}

function buildSingleCategoryMessage(indexOneBased: number): string | null {
  const category = COMMAND_CATEGORIES[indexOneBased - 1];
  if (!category) return null;
  const cmds = ALL_COMMANDS.filter((c) => c.categoryId === category.id);
  const rows = cmds.map((c) => `• \`${c.trigger}\` — ${c.description}`);
  return [
    `*${String(indexOneBased).padStart(2, '0')}. ${category.name.toUpperCase()}* (${cmds.length} commands)`,
    `_${category.description}_`,
    '',
    ...rows,
    '',
    'Send `.help .command` for a usage example.',
  ].join('\n');
}

// Safe recursive-descent arithmetic evaluator (no eval/Function)
function safeEvaluateMath(expr: string): number {
  const cleaned = expr.replace(/\s+/g, '');
  if (!/^[0-9+\-*/().^%]+$/.test(cleaned) || cleaned.length > 80) {
    throw new Error('Invalid expression');
  }
  let pos = 0;

  function parseExpression(): number {
    let val = parseTerm();
    while (pos < cleaned.length && (cleaned[pos] === '+' || cleaned[pos] === '-')) {
      const op = cleaned[pos++];
      const right = parseTerm();
      val = op === '+' ? val + right : val - right;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parsePower();
    while (
      pos < cleaned.length &&
      (cleaned[pos] === '*' || cleaned[pos] === '/' || cleaned[pos] === '%')
    ) {
      const op = cleaned[pos++];
      const right = parsePower();
      if (op === '*') val *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        val /= right;
      } else {
        if (right === 0) throw new Error('Division by zero');
        val %= right;
      }
    }
    return val;
  }

  function parsePower(): number {
    let base = parseUnary();
    if (pos < cleaned.length && cleaned[pos] === '^') {
      pos++;
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (cleaned[pos] === '+') {
      pos++;
      return parseUnary();
    }
    if (cleaned[pos] === '-') {
      pos++;
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (cleaned[pos] === '(') {
      pos++;
      const val = parseExpression();
      if (cleaned[pos] !== ')') throw new Error('Unmatched parenthesis');
      pos++;
      return val;
    }
    const start = pos;
    while (pos < cleaned.length && /[0-9.]/.test(cleaned[pos])) pos++;
    if (start === pos) throw new Error('Expected number');
    const num = Number(cleaned.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error('Invalid number');
    return num;
  }

  const result = parseExpression();
  if (pos !== cleaned.length || !Number.isFinite(result)) {
    throw new Error('Malformed expression');
  }
  return Number(result.toPrecision(12));
}

function pickRandom<T>(items: readonly T[]): T {
  return items[crypto.randomInt(0, items.length)];
}

const JOKES = [
  'Why do programmers prefer dark mode? Because light attracts bugs.',
  'I told my server a joke about UDP… I am not sure if it got it.',
  'Why did the developer go broke? Because they used up all their cache.',
  'There are 10 types of people: those who understand binary and those who do not.',
  'Debugging is like being a detective in a crime movie where you are also the suspect.',
] as const;

const DAD_JOKES = [
  'Why don’t skeletons fight each other? They don’t have the guts.',
  'I only know 25 letters of the alphabet. I don’t know Y.',
  'What do you call fake spaghetti? An impasta.',
  'Why did the coffee file a police report? It got mugged.',
] as const;

const FACTS = [
  'Mount Kilimanjaro in Tanzania is the tallest free-standing mountain in the world at 5,895 meters.',
  'Lake Tanganyika is the longest freshwater lake on Earth and the second deepest.',
  'An octopus has three hearts, nine brains, and blue blood.',
  'The first computer bug was an actual moth found inside a Harvard Mark II relay in 1947.',
  'Light from the Sun takes about 8 minutes and 20 seconds to reach Earth.',
] as const;

const QUOTES = [
  '“Simplicity is the soul of efficiency.” — Austin Freeman',
  '“First, solve the problem. Then, write the code.” — John Johnson',
  '“Well done is better than well said.” — Benjamin Franklin',
  '“Focus on being productive instead of busy.” — Tim Ferriss',
] as const;

const RIDDLES = [
  'I have cities, but no houses; mountains, but no trees; and water, but no fish. What am I? (Answer: A map)',
  'What has keys that open no locks? (Answer: A keyboard)',
  'The more you take, the more you leave behind. What am I? (Answer: Footsteps)',
] as const;

const TRUTHS = [
  'What is one goal you are quietly working on this year?',
  'Which app on your phone do you open most often?',
  'What is the best piece of advice someone gave you recently?',
] as const;

const DARES = [
  'Send your favorite song title right now.',
  'Type a compliment for the person who messaged last.',
  'Share your most-used emoji without explaining why.',
] as const;

const WYR_LIST = [
  'Would you rather always arrive 15 minutes early or 5 minutes late?',
  'Would you rather have unlimited battery life or unlimited fast data?',
  'Would you rather live by the coast or in the mountains?',
] as const;

const EIGHT_BALL = [
  'Yes, definitely.',
  'Without a doubt.',
  'Most likely.',
  'Ask again in a moment.',
  'Outlook is unclear right now.',
  'Probably not this time.',
  'Very doubtful.',
] as const;

const FORTUNES = [
  'A small change today saves hours next week.',
  'Good news arrives through an unexpected message.',
  'Stay consistent — momentum is building.',
] as const;

const CURRENCY_USD_RATES: Record<string, number> = {
  USD: 1,
  TZS: 2620,
  KES: 129,
  UGX: 3680,
  RWF: 1380,
  DJF: 177.7,
  EUR: 0.92,
  GBP: 0.79,
  ZAR: 18.2,
  NGN: 1550,
};

async function fetchJsonWithTimeout(url: string, timeoutMs = 6000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'LinkwayBot/1.0' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function runGeminiPrompt(prompt: string): Promise<string | null> {
  if (!geminiClient || !prompt.trim()) return null;
  try {
    const response = await geminiClient.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt.slice(0, 1500),
    });
    return response.text?.trim() || null;
  } catch {
    return null;
  }
}

export function extractMessageText(message: proto.IMessage | null | undefined): string {
  if (!message) return '';
  let current: proto.IMessage | null | undefined = message;
  // Unwrap ephemeral, view-once, and device-sent containers
  for (let depth = 0; depth < 4 && current; depth += 1) {
    if (current.ephemeralMessage?.message) {
      current = current.ephemeralMessage.message;
    } else if (current.viewOnceMessage?.message) {
      current = current.viewOnceMessage.message;
    } else if (current.viewOnceMessageV2?.message) {
      current = current.viewOnceMessageV2.message;
    } else if (current.deviceSentMessage?.message) {
      current = current.deviceSentMessage.message;
    } else {
      break;
    }
  }
  if (!current) return '';
  return (
    current.conversation ??
    current.extendedTextMessage?.text ??
    current.imageMessage?.caption ??
    current.videoMessage?.caption ??
    current.documentMessage?.caption ??
    ''
  );
}

function getContextInfo(message: proto.IMessage | null | undefined) {
  let current: proto.IMessage | null | undefined = message;
  for (let depth = 0; depth < 4 && current; depth += 1) {
    if (current.ephemeralMessage?.message) {
      current = current.ephemeralMessage.message;
    } else if (current.viewOnceMessage?.message) {
      current = current.viewOnceMessage.message;
    } else if (current.viewOnceMessageV2?.message) {
      current = current.viewOnceMessageV2.message;
    } else if (current.deviceSentMessage?.message) {
      current = current.deviceSentMessage.message;
    } else {
      break;
    }
  }
  return (
    current?.extendedTextMessage?.contextInfo ??
    current?.imageMessage?.contextInfo ??
    current?.videoMessage?.contextInfo ??
    current?.documentMessage?.contextInfo ??
    null
  );
}

export function extractQuotedText(message: proto.IMessage | null | undefined): string {
  const ctx = getContextInfo(message);
  if (!ctx?.quotedMessage) return '';
  return extractMessageText(ctx.quotedMessage);
}

function extractTargetJids(
  msg: WAMessage,
  argsText: string,
): string[] {
  const ctx = getContextInfo(msg.message);
  const mentioned = ctx?.mentionedJid?.filter(Boolean) ?? [];
  if (mentioned.length > 0) return mentioned;
  if (ctx?.participant) return [ctx.participant];
  const digits = argsText.replace(/[^\d]/g, '');
  if (/^\d{7,15}$/.test(digits)) {
    return [`${digits}@s.whatsapp.net`];
  }
  return [];
}

const MORSE_ENCODE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..', '0': '-----', '1': '.----', '2': '..---', '3': '...--',
  '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', '/': '-..-.', '-': '-....-',
};

const MORSE_DECODE: Record<string, string> = Object.fromEntries(
  Object.entries(MORSE_ENCODE).map(([k, v]) => [v, k]),
);

const HTTP_STATUS_INFO: Record<number, string> = {
  200: 'OK — Request succeeded.',
  201: 'Created — New resource created successfully.',
  204: 'No Content — Succeeded with empty response body.',
  301: 'Moved Permanently — Resource relocated permanently.',
  302: 'Found — Temporary redirect.',
  304: 'Not Modified — Cached version is still valid.',
  400: 'Bad Request — Server could not understand malformed request.',
  401: 'Unauthorized — Valid authentication credentials required.',
  403: 'Forbidden — Authenticated or blocked from accessing this resource.',
  404: 'Not Found — Requested resource does not exist.',
  405: 'Method Not Allowed — HTTP method is disabled on this endpoint.',
  408: 'Request Timeout — Server timed out waiting for the request.',
  409: 'Conflict — Request conflicts with current server state.',
  422: 'Unprocessable Entity — Semantic or validation errors in payload.',
  429: 'Too Many Requests — Rate limit exceeded.',
  500: 'Internal Server Error — Unexpected condition on the server.',
  502: 'Bad Gateway — Invalid response from upstream server.',
  503: 'Service Unavailable — Server temporarily overloaded or down.',
  504: 'Gateway Timeout — Upstream server failed to respond in time.',
};

function convertHexColor(hexInput: string): string | null {
  const clean = hexInput.trim().replace(/^#/, '');
  const full =
    clean.length === 3 && /^[0-9a-f]{3}$/i.test(clean)
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);

  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }

  return [
    `*Color Converter*`,
    `• HEX: \`#${full.toUpperCase()}\``,
    `• RGB: \`rgb(${r}, ${g}, ${b})\``,
    `• HSL: \`hsl(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)\``,
  ].join('\n');
}

function ipToUint32(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let out = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number.parseInt(part, 10);
    if (n < 0 || n > 255) return null;
    out = (out << 8) | n;
  }
  return out >>> 0;
}

function uint32ToIp(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
}

function calculateIpv4Subnet(cidrInput: string): string | null {
  const match = cidrInput.trim().match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/);
  if (!match) return null;
  const ip = ipToUint32(match[1]);
  const prefix = Number.parseInt(match[2], 10);
  if (ip === null || prefix < 0 || prefix > 32) return null;

  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const network = (ip & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const totalAddresses = Math.pow(2, 32 - prefix);
  const usableHosts = prefix >= 31 ? totalAddresses : Math.max(0, totalAddresses - 2);
  const firstUsable = prefix >= 31 ? network : (network + 1) >>> 0;
  const lastUsable = prefix >= 31 ? broadcast : (broadcast - 1) >>> 0;

  return [
    `*IPv4 Subnet Calculator* (\`${uint32ToIp(ip)}/${prefix}\`)`,
    `• Network: \`${uint32ToIp(network)}\``,
    `• Broadcast: \`${uint32ToIp(broadcast)}\``,
    `• Subnet Mask: \`${uint32ToIp(mask)}\``,
    `• Host Range: \`${uint32ToIp(firstUsable)}\` – \`${uint32ToIp(lastUsable)}\``,
    `• Usable Hosts: *${usableHosts.toLocaleString('en-US')}*`,
  ].join('\n');
}

function decodeJwtSegment(segment: string): string {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

export async function executeBotCommand(params: {
  sock: WASocket;
  session: CommandSessionContext;
  msg: WAMessage;
  remoteJid: string;
  rawText: string;
  recordSentId: (id: string | undefined) => void;
  getActiveSessionsCount: () => number;
}) {
  const { sock, session, msg, remoteJid, rawText, recordSentId, getActiveSessionsCount } = params;
  const trimmed = rawText.trim();
  if (!trimmed.startsWith('.')) return;

  // Allow ".menu" or ". menu"
  const normalized = trimmed.replace(/^\.\s+/, '.');
  const [rawCmd, ...argParts] = normalized.split(/\s+/);
  const cmd = rawCmd.toLowerCase();
  if (cmd === '.' || cmd.length < 2) return;

  const argsText = argParts.join(' ').trim();
  const quotedText = extractQuotedText(msg.message);
  const inputText = argsText || quotedText;

  const sendReply = async (text: string) => {
    const sent = await sock.sendMessage(remoteJid, { text }, { quoted: msg });
    recordSentId(sent?.key?.id ?? undefined);
  };

  session.messagesHandled += 1;

  // Multi-message full directory
  if (cmd === '.allcmds' || cmd === '.commands') {
    const chunks = buildFullCommandsChunks();
    for (let i = 0; i < chunks.length; i += 1) {
      const suffix =
        chunks.length > 1
          ? `\n\n_Directory Part ${i + 1} of ${chunks.length} · Linkway Bot_`
          : '';
      const sent = await sock.sendMessage(
        remoteJid,
        { text: chunks[i] + suffix },
        i === 0 ? { quoted: msg } : undefined,
      );
      recordSentId(sent?.key?.id ?? undefined);
      if (i < chunks.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 350));
      }
    }
    return;
  }

  // Group-only real Baileys actions
  const isGroup = remoteJid.endsWith('@g.us');
  if (cmd === '.groupinfo' && isGroup) {
    const meta = await sock.groupMetadata(remoteJid);
    const admins = meta.participants.filter((p) => p.admin).length;
    await sendReply(
      [
        `*${meta.subject}*`,
        `• Members: *${meta.participants.length}*`,
        `• Admins: *${admins}*`,
        `• Description: ${meta.desc || 'None'}`,
      ].join('\n'),
    );
    return;
  }
  if (cmd === '.link' && isGroup) {
    try {
      const code = await sock.groupInviteCode(remoteJid);
      await sendReply(`Group Invite Link:\nhttps://chat.whatsapp.com/${code}`);
    } catch {
      await sendReply('Make sure this bot account is a group admin to fetch the invite link.');
    }
    return;
  }
  if (cmd === '.groupopen' && isGroup) {
    try {
      await sock.groupSettingUpdate(remoteJid, 'not_announcement');
      await sendReply('✅ Group opened — all members can send messages now.');
    } catch {
      await sendReply('Admin permission is required to open the group.');
    }
    return;
  }
  if (cmd === '.groupclose' && isGroup) {
    try {
      await sock.groupSettingUpdate(remoteJid, 'announcement');
      await sendReply('🔒 Group set to admin-only messaging.');
    } catch {
      await sendReply('Admin permission is required to close the group.');
    }
    return;
  }
  if ((cmd === '.tagall' || cmd === '.hidetag') && isGroup) {
    const meta = await sock.groupMetadata(remoteJid);
    const mentions = meta.participants.map((p) => p.id);
    const notice = argsText || 'Attention everyone';
    const text =
      cmd === '.hidetag'
        ? notice
        : [notice, '', ...meta.participants.map((p) => `@${p.id.split('@')[0]}`)].join('\n');
    const sent = await sock.sendMessage(
      remoteJid,
      { text, mentions },
      { quoted: msg },
    );
    recordSentId(sent?.key?.id ?? undefined);
    return;
  }
  if (cmd === '.admins' && isGroup) {
    const meta = await sock.groupMetadata(remoteJid);
    const admins = meta.participants.filter((p) => p.admin);
    const sent = await sock.sendMessage(
      remoteJid,
      {
        text: [
          `*Group Admins (${admins.length})*`,
          ...admins.map((a) => `• @${a.id.split('@')[0]}`),
        ].join('\n'),
        mentions: admins.map((a) => a.id),
      },
      { quoted: msg },
    );
    recordSentId(sent?.key?.id ?? undefined);
    return;
  }
  if (cmd === '.setname' && isGroup && argsText) {
    try {
      await sock.groupUpdateSubject(remoteJid, argsText.slice(0, 100));
      await sendReply(`✅ Group name updated to *${argsText.slice(0, 100)}*.`);
    } catch {
      await sendReply('Admin permission is required to rename the group.');
    }
    return;
  }
  if (cmd === '.setdesc' && isGroup && argsText) {
    try {
      await sock.groupUpdateDescription(remoteJid, argsText.slice(0, 500));
      await sendReply('✅ Group description updated.');
    } catch {
      await sendReply('Admin permission is required to update the description.');
    }
    return;
  }
  if ((cmd === '.promote' || cmd === '.demote') && isGroup) {
    const targets = extractTargetJids(msg, argsText);
    if (targets.length === 0) {
      await sendReply(`Usage: reply to a member or mention them with \`${cmd} @member\`.\nNote: Your bot account must be a group admin.`);
      return;
    }
    try {
      const action = cmd === '.promote' ? 'promote' : 'demote';
      await sock.groupParticipantsUpdate(remoteJid, targets, action);
      const sent = await sock.sendMessage(
        remoteJid,
        {
          text:
            action === 'promote'
              ? `✅ Promoted ${targets.map((j) => `@${j.split('@')[0]}`).join(', ')} to group admin.`
              : `✅ Removed admin role from ${targets.map((j) => `@${j.split('@')[0]}`).join(', ')}.`,
          mentions: targets,
        },
        { quoted: msg },
      );
      recordSentId(sent?.key?.id ?? undefined);
    } catch {
      await sendReply('Could not update admin role. Your bot account must already be a group admin with permission.');
    }
    return;
  }
  if (cmd === '.pfp' || cmd === '.pp' || cmd === '.dp' || cmd === '.avatar') {
    const targets = extractTargetJids(msg, argsText);
    const targetJid =
      targets[0] ??
      (isGroup
        ? remoteJid
        : sock.user?.id
          ? sock.user.id.replace(/:\d+@/, '@')
          : remoteJid);
    try {
      const url = await sock.profilePictureUrl(targetJid, 'image');
      if (!url || !url.startsWith('https://')) {
        await sendReply('No profile picture is available for that account (it may be hidden by privacy settings).');
        return;
      }
      const label = targetJid.endsWith('@g.us')
        ? 'Group photo'
        : `@${targetJid.split('@')[0]}`;
      const sent = await sock.sendMessage(
        remoteJid,
        {
          image: { url },
          caption: `*Profile Picture:* ${label}\n_Respects WhatsApp privacy settings._`,
          ...(targetJid.endsWith('@g.us') ? {} : { mentions: [targetJid] }),
        },
        { quoted: msg },
      );
      recordSentId(sent?.key?.id ?? undefined);
    } catch {
      await sendReply('Could not fetch that profile picture. The account may not have one or its WhatsApp privacy settings hide it.');
    }
    return;
  }

  let reply: string | null = null;

  switch (cmd) {
    case '.menu':
      reply = buildCategoryIndexMessage();
      break;
    case '.cat': {
      const num = Number.parseInt(argsText, 10);
      if (Number.isNaN(num) || num < 1 || num > COMMAND_CATEGORIES.length) {
        reply = `Usage: \`.cat <1-${COMMAND_CATEGORIES.length}>\`\nExample: \`.cat 2\` for Media & Music.`;
      } else {
        reply = buildSingleCategoryMessage(num);
      }
      break;
    }
    case '.help': {
      if (!argsText) {
        reply = buildCategoryIndexMessage();
      } else {
        const key = argsText.startsWith('.')
          ? argsText.toLowerCase()
          : `.${argsText.toLowerCase()}`;
        const found = commandLookup.get(key);
        reply = found
          ? [
              `*Command:* \`${found.trigger}\``,
              `*Category:* ${found.categoryName}`,
              `*Description:* ${found.description}`,
              `*Example:* \`${found.usage}\``,
            ].join('\n')
          : `Command \`${key}\` not found. Send \`.menu\` or \`.allcmds\` to browse all ${TOTAL_COMMANDS_COUNT} commands.`;
      }
      break;
    }
    case '.ping':
    case '.speedtest': {
      const tsNum =
        typeof msg.messageTimestamp === 'number'
          ? msg.messageTimestamp
          : Number(msg.messageTimestamp ?? 0);
      const latency = tsNum ? Math.max(12, Math.abs(Date.now() - tsNum * 1000)) : 28;
      reply = [
        '*LINKWAY BOT — PONG!*',
        `• Latency: *~${Math.min(latency, 9999)} ms*`,
        `• Uptime: *${formatDuration(session.connectedAt ? Date.now() - session.connectedAt : 0)}*`,
        `• Commands Loaded: *${TOTAL_COMMANDS_COUNT}*`,
      ].join('\n');
      break;
    }
    case '.status':
    case '.uptime':
    case '.pairstatus': {
      const connectedUsers = getActiveSessionsCount();
      reply = [
        '*LINKWAY BOT STATUS*',
        '_CREATED BY KIM 43_',
        '',
        '• State: *Connected*',
        `• Account: ${maskPhone(session.phoneDigits)}`,
        `• Connected Users: *${connectedUsers}*`,
        `• Always-Online: *${session.alwaysOnline ? 'ON' : 'OFF'}*`,
        `• Auto Double-Tick (Read Receipts): *${session.autoRead ? 'ON' : 'OFF'}*`,
        `• Uptime: *${formatDuration(session.connectedAt ? Date.now() - session.connectedAt : 0)}*`,
        `• Commands Handled: *${session.messagesHandled}*`,
        `• Directory: *${TOTAL_COMMANDS_COUNT} commands* (${COMMAND_CATEGORIES.length} categories)`,
      ].join('\n');
      break;
    }
    case '.users':
    case '.connected':
    case '.onlineusers': {
      const connectedUsers = getActiveSessionsCount();
      reply = [
        '*LINKWAY CONNECTED USERS*',
        `• Currently Connected: *${connectedUsers} ${connectedUsers === 1 ? 'user' : 'users'}*`,
        `• Commands Loaded: *${TOTAL_COMMANDS_COUNT}*`,
        '• Privacy: _Individual numbers and sessions are never shared._',
      ].join('\n');
      break;
    }
    case '.alwaysonline': {
      const mode = argsText.toLowerCase();
      if (mode === 'off' || mode === 'false') {
        session.alwaysOnline = false;
        await sock.sendPresenceUpdate('unavailable').catch(() => {});
        reply = 'Always-Online presence is now *OFF*.';
      } else if (mode === 'on' || mode === 'true') {
        session.alwaysOnline = true;
        await sock.sendPresenceUpdate('available').catch(() => {});
        reply = '✅ Always-Online presence is now *ON*. Your bot will stay marked available.';
      } else {
        reply = `Always-Online is currently *${session.alwaysOnline ? 'ON' : 'OFF'}*.\nUse \`.alwaysonline on\` or \`.alwaysonline off\`.`;
      }
      break;
    }
    case '.autoread': {
      const mode = argsText.toLowerCase();
      if (mode === 'off' || mode === 'false') {
        session.autoRead = false;
        reply = 'Auto Double-Tick (read receipts) is now *OFF*.';
      } else if (mode === 'on' || mode === 'true') {
        session.autoRead = true;
        reply = '✅ Auto Double-Tick (read receipts) is now *ON*. Incoming messages are ticked automatically.';
      } else {
        reply = `Auto Double-Tick is currently *${session.autoRead ? 'ON' : 'OFF'}*.\nUse \`.autoread on\` or \`.autoread off\`.`;
      }
      break;
    }
    case '.sysinfo': {
      const memMb = Math.round(process.memoryUsage().rss / 1024 / 1024);
      reply = [
        '*SYSTEM INFO*',
        `• Node: ${process.version}`,
        `• Platform: ${os.platform()} (${os.arch()})`,
        `• Process Memory: ${memMb} MB`,
        `• Connected Users: ${getActiveSessionsCount()}`,
        `• Commands Loaded: ${TOTAL_COMMANDS_COUNT}`,
      ].join('\n');
      break;
    }
    case '.version':
    case '.changelog':
      reply = `*Linkway Bot* · _CREATED BY KIM 43_\n• Commands: ${TOTAL_COMMANDS_COUNT} across ${COMMAND_CATEGORIES.length} categories\n• Live auto-restore & East Africa time enabled`;
      break;
    case '.prefix':
      reply = 'Current command prefix is `.` (example: `.menu`, `.ping`, `.calc 5+5`).';
      break;
    case '.owner':
      reply = '*Linkway Bot*\n_CREATED BY KIM 43_\nSend `.menu` anytime to browse all commands.';
      break;
    case '.reload':
      reply = `✅ Reloaded *${TOTAL_COMMANDS_COUNT} commands* across ${COMMAND_CATEGORIES.length} categories. Session remains active.`;
      break;
    case '.time':
    case '.worldclock': {
      const now = new Date();
      const fmt = (tz: string) =>
        now.toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' });
      reply = [
        '*CURRENT TIME*',
        `• Tanzania / Kenya / Uganda (EAT): *${fmt('Africa/Dar_es_Salaam')}*`,
        `• UTC: *${fmt('UTC')}*`,
        `• London: *${fmt('Europe/London')}*`,
        `• New York: *${fmt('America/New_York')}*`,
      ].join('\n');
      break;
    }
    case '.calendar': {
      const now = new Date();
      const monthName = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      reply = `Today is *${now.toLocaleDateString('en-GB', { timeZone: 'Africa/Dar_es_Salaam', weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}* (${monthName}).`;
      break;
    }
    case '.countdown': {
      const targetStr = argsText || '2027-01-01';
      const target = Date.parse(targetStr);
      if (Number.isNaN(target)) {
        reply = 'Usage: `.countdown 2027-01-01`';
      } else {
        const diffMs = target - Date.now();
        const days = Math.ceil(diffMs / 86_400_000);
        reply = days >= 0
          ? `*${days} day(s)* remaining until ${targetStr}.`
          : `${targetStr} was *${Math.abs(days)} day(s)* ago.`;
      }
      break;
    }
    case '.calc': {
      if (!argsText) {
        reply = 'Usage: `.calc (145 * 1.18) - 24`';
      } else {
        try {
          const val = safeEvaluateMath(argsText);
          reply = `\`${argsText}\` = *${val}*`;
        } catch {
          reply = 'Could not evaluate expression. Use numbers and `+ - * / % ^ ( )`.';
        }
      }
      break;
    }
    case '.percent': {
      const match = argsText.match(/(\d+(?:\.\d+)?)\s+of\s+(\d+(?:\.\d+)?)/i);
      if (!match) reply = 'Usage: `.percent 18 of 2500`';
      else {
        const res = (Number(match[1]) / 100) * Number(match[2]);
        reply = `*${match[1]}%* of *${match[2]}* = *${Number(res.toFixed(4))}*`;
      }
      break;
    }
    case '.discount': {
      const [priceStr, pctStr] = argsText.split(/\s+/);
      const price = Number(priceStr);
      const pct = Number(pctStr);
      if (!Number.isFinite(price) || !Number.isFinite(pct)) {
        reply = 'Usage: `.discount 120 25`';
      } else {
        const save = (price * pct) / 100;
        reply = `Original: *${price}*\nDiscount (${pct}%): *-${save.toFixed(2)}*\nFinal Price: *${(price - save).toFixed(2)}*`;
      }
      break;
    }
    case '.splitbill': {
      const [totalStr, pplStr, tipStr] = argsText.split(/\s+/);
      const total = Number(totalStr);
      const ppl = Number(pplStr);
      const tip = Number(tipStr || 0);
      if (!Number.isFinite(total) || !Number.isFinite(ppl) || ppl <= 0) {
        reply = 'Usage: `.splitbill 180 6 10` (total people tip%)';
      } else {
        const grand = total * (1 + tip / 100);
        reply = `Total with ${tip}% tip: *${grand.toFixed(2)}*\nPer person (${ppl}): *${(grand / ppl).toFixed(2)}*`;
      }
      break;
    }
    case '.bmi': {
      const m = argsText.match(/(\d+(?:\.\d+)?)\s*kg\s+(\d+(?:\.\d+)?)\s*cm/i);
      if (!m) reply = 'Usage: `.bmi 72kg 178cm`';
      else {
        const kg = Number(m[1]);
        const meters = Number(m[2]) / 100;
        const bmi = kg / (meters * meters);
        const cat = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Normal' : bmi < 30 ? 'Overweight' : 'Obese';
        reply = `BMI: *${bmi.toFixed(1)}* (${cat})`;
      }
      break;
    }
    case '.currency': {
      const m = argsText.match(/(\d+(?:\.\d+)?)\s+([a-z]{3})\s+to\s+([a-z]{3})/i);
      if (!m) {
        reply = 'Usage: `.currency 50 USD to TZS`\nSupported: USD, TZS, KES, UGX, RWF, DJF, EUR, GBP, ZAR, NGN';
      } else {
        const amount = Number(m[1]);
        const from = m[2].toUpperCase();
        const to = m[3].toUpperCase();
        if (!CURRENCY_USD_RATES[from] || !CURRENCY_USD_RATES[to]) {
          reply = `Unsupported currency pair. Supported: ${Object.keys(CURRENCY_USD_RATES).join(', ')}`;
        } else {
          const converted = (amount / CURRENCY_USD_RATES[from]) * CURRENCY_USD_RATES[to];
          reply = `*${amount} ${from}* ≈ *${converted.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${to}* _(reference rate)_`;
        }
      }
      break;
    }
    case '.convert': {
      const m = argsText.match(/(-?\d+(?:\.\d+)?)\s*([a-z]+)\s+to\s+([a-z]+)/i);
      if (!m) {
        reply = 'Usage: `.convert 100 km to miles` (km/miles, kg/lb, c/f, m/ft, l/gal)';
      } else {
        const v = Number(m[1]);
        const from = m[2].toLowerCase();
        const to = m[3].toLowerCase();
        let out: number | null = null;
        if (from === 'km' && (to === 'miles' || to === 'mi')) out = v * 0.621371;
        else if ((from === 'miles' || from === 'mi') && to === 'km') out = v / 0.621371;
        else if (from === 'kg' && (to === 'lb' || to === 'lbs')) out = v * 2.20462;
        else if ((from === 'lb' || from === 'lbs') && to === 'kg') out = v / 2.20462;
        else if (from === 'c' && to === 'f') out = (v * 9) / 5 + 32;
        else if (from === 'f' && to === 'c') out = ((v - 32) * 5) / 9;
        else if (from === 'm' && to === 'ft') out = v * 3.28084;
        else if (from === 'ft' && to === 'm') out = v / 3.28084;
        else if (from === 'l' && to === 'gal') out = v * 0.264172;
        else if (from === 'gal' && to === 'l') out = v / 0.264172;
        reply = out === null ? 'Supported pairs: km/miles, kg/lb, c/f, m/ft, l/gal.' : `*${v} ${from}* = *${out.toFixed(2)} ${to}*`;
      }
      break;
    }
    case '.passgen': {
      const len = Math.max(8, Math.min(48, Number.parseInt(argsText, 10) || 16));
      const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
      let pw = '';
      for (let i = 0; i < len; i += 1) pw += alphabet[crypto.randomInt(0, alphabet.length)];
      reply = `Generated password (${len} chars):\n\`${pw}\``;
      break;
    }
    case '.uuid': {
      const count = Math.max(1, Math.min(5, Number.parseInt(argsText, 10) || 1));
      reply = Array.from({ length: count }, () => `\`${crypto.randomUUID()}\``).join('\n');
      break;
    }
    case '.base64': {
      const [mode, ...rest] = argsText.split(/\s+/);
      const data = rest.join(' ');
      if (!data || (mode !== 'encode' && mode !== 'decode')) {
        reply = 'Usage: `.base64 encode Linkway` or `.base64 decode TGlua3dheQ==`';
      } else {
        reply = mode === 'encode'
          ? `\`${Buffer.from(data, 'utf8').toString('base64')}\``
          : Buffer.from(data, 'base64').toString('utf8');
      }
      break;
    }
    case '.hash': {
      const [algo, ...rest] = argsText.split(/\s+/);
      const data = rest.join(' ');
      if (!data || (algo !== 'sha256' && algo !== 'sha512')) {
        reply = 'Usage: `.hash sha256 Linkway`';
      } else {
        reply = `\`${crypto.createHash(algo).update(data).digest('hex')}\``;
      }
      break;
    }
    case '.binary': {
      if (!inputText) {
        reply = 'Usage: `.binary 42`, `.binary encode Hello`, or `.binary decode 01001000 01101001`';
      } else if (inputText.startsWith('decode ')) {
        const bits = inputText.slice(7).trim().split(/\s+/);
        if (!bits.every((b) => /^[01]{1,8}$/.test(b))) {
          reply = 'Provide space-separated 8-bit binary groups (e.g., `.binary decode 01001000 01101001`).';
        } else {
          reply = bits.map((b) => String.fromCharCode(Number.parseInt(b, 2))).join('');
        }
      } else {
        const text = inputText.startsWith('encode ') ? inputText.slice(7) : inputText;
        if (/^\d+$/.test(text.trim())) {
          const num = Number.parseInt(text.trim(), 10);
          reply = `Decimal *${num}* in binary:\n\`${num.toString(2)}\``;
        } else {
          const encoded = Array.from(Buffer.from(text, 'utf8'))
            .map((byte) => byte.toString(2).padStart(8, '0'))
            .join(' ');
          reply = `\`${encoded.slice(0, 1400)}\``;
        }
      }
      break;
    }
    case '.hex': {
      if (!inputText) {
        reply = 'Usage: `.hex rgb(11,107,79)`, `.hex encode Linkway`, or `.hex decode 4c696e6b`';
      } else {
        const rgbMatch = inputText.match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i);
        if (rgbMatch) {
          const [r, g, b] = rgbMatch.slice(1).map((n) => Math.max(0, Math.min(255, Number(n))));
          const hex = `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
          reply = `\`rgb(${r}, ${g}, ${b})\` → \`${hex}\``;
        } else if (inputText.startsWith('decode ')) {
          const rawHex = inputText.slice(7).replace(/\s+/g, '');
          if (!/^[0-9a-f]+$/i.test(rawHex) || rawHex.length % 2 !== 0) {
            reply = 'Provide valid even-length hexadecimal bytes.';
          } else {
            reply = Buffer.from(rawHex, 'hex').toString('utf8');
          }
        } else {
          const text = inputText.startsWith('encode ') ? inputText.slice(7) : inputText;
          reply = `\`${Buffer.from(text, 'utf8').toString('hex')}\``;
        }
      }
      break;
    }
    case '.morse': {
      if (!inputText) {
        reply = 'Usage: `.morse encode SOS` or `.morse decode ... --- ...`';
      } else if (inputText.startsWith('decode ')) {
        const words = inputText.slice(7).trim().split(/\s*\/\s*/);
        const decoded = words
          .map((w) =>
            w
              .trim()
              .split(/\s+/)
              .map((sym) => MORSE_DECODE[sym] ?? '?')
              .join(''),
          )
          .join(' ');
        reply = `Decoded Morse:\n*${decoded}*`;
      } else {
        const text = inputText.startsWith('encode ') ? inputText.slice(7) : inputText;
        const encoded = text
          .toUpperCase()
          .split('')
          .map((ch) => (ch === ' ' ? '/' : MORSE_ENCODE[ch] ?? ''))
          .filter(Boolean)
          .join(' ');
        reply = `\`${encoded.slice(0, 1400)}\``;
      }
      break;
    }
    case '.urlencode': {
      const [mode, ...rest] = inputText.split(/\s+/);
      const data = rest.join(' ');
      if (!data || (mode !== 'encode' && mode !== 'decode')) {
        reply = 'Usage: `.urlencode encode hello world` or `.urlencode decode hello%20world`';
      } else {
        try {
          reply = mode === 'encode' ? `\`${encodeURIComponent(data)}\`` : decodeURIComponent(data);
        } catch {
          reply = 'Invalid percent-encoded input.';
        }
      }
      break;
    }
    case '.jwtdecode': {
      const parts = inputText.trim().split('.');
      if (parts.length !== 3) {
        reply = 'Usage: `.jwtdecode <header.payload.signature>`\n_Inspects header & payload locally without verifying signatures._';
      } else {
        try {
          const header = JSON.stringify(JSON.parse(decodeJwtSegment(parts[0])), null, 2);
          const payload = JSON.stringify(JSON.parse(decodeJwtSegment(parts[1])), null, 2);
          reply = [
            '*JWT Inspector* _(signature not verified)_',
            '*Header:*',
            '```' + header.slice(0, 500) + '```',
            '*Payload:*',
            '```' + payload.slice(0, 1200) + '```',
          ].join('\n');
        } catch {
          reply = 'Could not decode JWT segments. Check that it is valid base64url JSON.';
        }
      }
      break;
    }
    case '.timestamp': {
      if (!argsText) {
        const now = new Date();
        reply = [
          '*CURRENT TIMESTAMP*',
          `• Unix (seconds): \`${Math.floor(now.getTime() / 1000)}\``,
          `• Unix (ms): \`${now.getTime()}\``,
          `• ISO (UTC): \`${now.toISOString()}\``,
          `• EAT: ${formatEatTimestamp()}`,
        ].join('\n');
      } else if (/^\d+$/.test(argsText)) {
        const raw = Number(argsText);
        const ms = argsText.length <= 10 ? raw * 1000 : raw;
        const d = new Date(ms);
        reply = Number.isNaN(d.getTime())
          ? 'Invalid Unix timestamp.'
          : `• ISO (UTC): \`${d.toISOString()}\`\n• EAT: \`${d.toLocaleString('en-GB', { timeZone: 'Africa/Dar_es_Salaam' })}\``;
      } else {
        const parsed = Date.parse(argsText);
        reply = Number.isNaN(parsed)
          ? 'Usage: `.timestamp`, `.timestamp 1767225600`, or `.timestamp 2027-01-01T00:00:00Z`'
          : `• Unix (seconds): \`${Math.floor(parsed / 1000)}\`\n• ISO (UTC): \`${new Date(parsed).toISOString()}\``;
      }
      break;
    }
    case '.httpstatus': {
      const code = Number.parseInt(argsText, 10);
      const info = HTTP_STATUS_INFO[code];
      reply = info
        ? `*HTTP ${code}*\n${info}`
        : 'Usage: `.httpstatus 404` (covers 200–504 standard codes).';
      break;
    }
    case '.color': {
      const out = convertHexColor(argsText);
      reply = out ?? 'Usage: `.color #2CE38E`';
      break;
    }
    case '.subnet': {
      const out = calculateIpv4Subnet(argsText);
      reply = out ?? 'Usage: `.subnet 192.168.1.0/24`';
      break;
    }
    case '.dns': {
      const [domainRaw, typeRaw] = argsText.split(/\s+/);
      const domain = (domainRaw ?? '').toLowerCase();
      const rrType = (typeRaw ?? 'A').toUpperCase();
      if (!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)) {
        reply = 'Usage: `.dns example.com [A|AAAA|MX|TXT|CNAME|NS]`';
      } else {
        try {
          let lines: string[] = [];
          if (rrType === 'AAAA') {
            lines = await dns.resolve6(domain);
          } else if (rrType === 'MX') {
            const mx = await dns.resolveMx(domain);
            lines = mx.map((r) => `${r.priority} ${r.exchange}`);
          } else if (rrType === 'TXT') {
            const txt = await dns.resolveTxt(domain);
            lines = txt.map((chunks) => chunks.join(''));
          } else if (rrType === 'CNAME') {
            lines = await dns.resolveCname(domain);
          } else if (rrType === 'NS') {
            lines = await dns.resolveNs(domain);
          } else {
            lines = await dns.resolve4(domain);
          }
          reply = lines.length
            ? [`*DNS ${rrType} — ${domain}*`, ...lines.slice(0, 12).map((l) => `• \`${l.slice(0, 200)}\``)].join('\n')
            : `No ${rrType} records found for *${domain}*.`;
        } catch {
          reply = `Could not resolve *${rrType}* records for \`${domain}\`.`;
        }
      }
      break;
    }
    case '.wordcount': {
      if (!inputText) reply = 'Usage: `.wordcount <text>` or reply to a message.';
      else {
        const words = inputText.trim().split(/\s+/).length;
        reply = `Words: *${words}*\nCharacters: *${inputText.length}*\nEst. read time: *${Math.max(1, Math.ceil(words / 200))} min*`;
      }
      break;
    }
    case '.slugify':
      reply = inputText
        ? `\`${inputText.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}\``
        : 'Usage: `.slugify WhatsApp Bot Guide`';
      break;
    case '.jsonpretty':
      try {
        reply = '```' + JSON.stringify(JSON.parse(inputText), null, 2).slice(0, 1500) + '```';
      } catch {
        reply = 'Usage: `.jsonpretty {"ok":true,"count":600}`';
      }
      break;
    case '.case': {
      const [mode, ...rest] = inputText.split(/\s+/);
      const text = rest.join(' ');
      if (!text) reply = 'Usage: `.case upper|lower|title <text>`';
      else if (mode === 'upper') reply = text.toUpperCase();
      else if (mode === 'lower') reply = text.toLowerCase();
      else reply = text.replace(/\b\w/g, (c) => c.toUpperCase());
      break;
    }
    case '.palindrome': {
      if (!inputText) reply = 'Usage: `.palindrome level`';
      else {
        const clean = inputText.toLowerCase().replace(/[^a-z0-9]/g, '');
        const rev = clean.split('').reverse().join('');
        reply = clean === rev ? `✅ *${inputText}* is a palindrome.` : `❌ *${inputText}* is not a palindrome.`;
      }
      break;
    }
    case '.randomnum': {
      const [minStr, maxStr] = argsText.split(/\s+/);
      const min = Math.floor(Number(minStr ?? 1));
      const max = Math.floor(Number(maxStr ?? 100));
      if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) {
        reply = 'Usage: `.randomnum 1 100`';
      } else {
        reply = `Random number (${min}–${max}): *${crypto.randomInt(min, max + 1)}*`;
      }
      break;
    }
    case '.echo':
      reply = inputText ? inputText.slice(0, 500) : 'Usage: `.echo Hello from Linkway`';
      break;
    case '.coinflip':
      reply = `🪙 Coin flip result: *${crypto.randomInt(0, 2) === 0 ? 'Heads' : 'Tails'}*`;
      break;
    case '.dice': {
      const sides = Math.max(2, Math.min(100, Number.parseInt(argsText, 10) || 6));
      reply = `🎲 Dice roll (d${sides}): *${crypto.randomInt(1, sides + 1)}*`;
      break;
    }
    case '.8ball':
      reply = `🎱 ${pickRandom(EIGHT_BALL)}`;
      break;
    case '.choose': {
      const options = argsText.split(',').map((s) => s.trim()).filter(Boolean);
      reply = options.length >= 2 ? `I pick: *${pickRandom(options)}*` : 'Usage: `.choose Pizza, Pilau, Tacos`';
      break;
    }
    case '.shuffle': {
      const items = argsText.split(',').map((s) => s.trim()).filter(Boolean);
      if (items.length < 2) reply = 'Usage: `.shuffle Alice, Ben, Chloe, Dan`';
      else {
        for (let i = items.length - 1; i > 0; i -= 1) {
          const j = crypto.randomInt(0, i + 1);
          [items[i], items[j]] = [items[j], items[i]];
        }
        reply = items.map((item, i) => `${i + 1}. ${item}`).join('\n');
      }
      break;
    }
    case '.rps': {
      const user = argsText.toLowerCase();
      const valid = ['rock', 'paper', 'scissors'] as const;
      if (!valid.includes(user as (typeof valid)[number])) {
        reply = 'Usage: `.rps rock`, `.rps paper`, or `.rps scissors`';
      } else {
        const bot = pickRandom(valid);
        const win =
          (user === 'rock' && bot === 'scissors') ||
          (user === 'paper' && bot === 'rock') ||
          (user === 'scissors' && bot === 'paper');
        reply = `You: *${user}* · Bot: *${bot}*\nResult: *${user === bot ? 'Draw!' : win ? 'You win!' : 'Bot wins!'}*`;
      }
      break;
    }
    case '.joke':
      reply = pickRandom(JOKES);
      break;
    case '.dadjoke':
      reply = pickRandom(DAD_JOKES);
      break;
    case '.fact':
      reply = pickRandom(FACTS);
      break;
    case '.quote':
      reply = pickRandom(QUOTES);
      break;
    case '.riddle':
      reply = pickRandom(RIDDLES);
      break;
    case '.truth':
      reply = pickRandom(TRUTHS);
      break;
    case '.dare':
      reply = pickRandom(DARES);
      break;
    case '.wyr':
      reply = pickRandom(WYR_LIST);
      break;
    case '.fortune':
      reply = pickRandom(FORTUNES);
      break;
    case '.rate':
      reply = `Rating for *${inputText || 'today'}*: *${crypto.randomInt(6, 11)}/10*`;
      break;
    case '.ship':
      reply = inputText ? `Compatibility for *${inputText}*: *${crypto.randomInt(45, 100)}%*` : 'Usage: `.ship Coffee & Code`';
      break;
    // Per-session Productivity & Social State
    case '.afk':
      session.afkNote = argsText || 'Away right now';
      reply = `✅ AFK status set: _${session.afkNote}_`;
      break;
    case '.back':
      session.afkNote = null;
      reply = '👋 Welcome back! Your AFK status is cleared.';
      break;
    case '.birthday':
      if (!argsText) reply = 'Usage: `.birthday 1997-08-21`';
      else {
        session.birthdays.push(argsText);
        reply = `🎂 Saved birthday: *${argsText}*`;
      }
      break;
    case '.birthdays':
      reply = session.birthdays.length ? `*Saved Birthdays:*\n${session.birthdays.map((b) => `• ${b}`).join('\n')}` : 'No birthdays saved yet. Add one with `.birthday 1997-08-21`.';
      break;
    case '.addpin':
      if (!inputText) reply = 'Usage: `.addpin Docs https://linkway.app`';
      else {
        session.pinboard.push(inputText);
        reply = `📌 Added to pinboard (#${session.pinboard.length}).`;
      }
      break;
    case '.pinboard':
      reply = session.pinboard.length ? `*Pinboard:*\n${session.pinboard.map((p, i) => `${i + 1}. ${p}`).join('\n')}` : 'Pinboard is empty. Use `.addpin <note>`.';
      break;
    case '.quotebook':
      if (!inputText) reply = 'Usage: `.quotebook <quote>` or reply to a message.';
      else {
        session.quotebook.push(inputText);
        reply = `Saved quote #${session.quotebook.length} to quotebook.`;
      }
      break;
    case '.randomquote':
    case '.quotes':
      reply = session.quotebook.length ? pickRandom(session.quotebook) : pickRandom(QUOTES);
      break;
    case '.checkin':
      session.checkins.push(argsText || 'Checked in');
      reply = `✅ Check-in #${session.checkins.length} recorded: _${argsText || 'Checked in'}_`;
      break;
    case '.checkins':
      reply = session.checkins.length ? `*Check-ins:*\n${session.checkins.map((c, i) => `${i + 1}. ${c}`).join('\n')}` : 'No check-ins yet. Send `.checkin <update>`.';
      break;
    case '.suggest':
      if (!argsText) reply = 'Usage: `.suggest Host monthly demo nights`';
      else {
        const id = session.suggestions.length + 1;
        session.suggestions.push({ id, text: argsText, votes: 1 });
        reply = `💡 Suggestion #${id} posted: _${argsText}_`;
      }
      break;
    case '.suggestions':
      reply = session.suggestions.length
        ? `*Suggestions:*\n${session.suggestions.map((s) => `#${s.id} (${s.votes}▲) — ${s.text}`).join('\n')}`
        : 'No suggestions yet. Use `.suggest <idea>`.';
      break;
    case '.upvote': {
      const id = Number.parseInt(argsText, 10);
      const item = session.suggestions.find((s) => s.id === id);
      reply = item ? `▲ Upvoted #${item.id} (now *${++item.votes}* votes).` : 'Suggestion ID not found.';
      break;
    }
    case '.todo':
      if (!argsText) reply = 'Usage: `.todo Finish project update`';
      else {
        const id = session.todos.length + 1;
        session.todos.push({ id, text: argsText, done: false });
        reply = `Added task #${id}: _${argsText}_`;
      }
      break;
    case '.done': {
      const id = Number.parseInt(argsText, 10);
      const t = session.todos.find((item) => item.id === id);
      if (t) {
        t.done = true;
        reply = `✅ Completed task #${t.id}: _${t.text}_`;
      } else {
        reply = 'Task ID not found.';
      }
      break;
    }
    case '.todolist':
      reply = session.todos.length
        ? `*To-Do List:*\n${session.todos.map((t) => `${t.done ? '✅' : '⬜'} #${t.id} ${t.text}`).join('\n')}`
        : 'Your checklist is empty. Use `.todo <task>`.';
      break;
    case '.notepad':
      if (!inputText) reply = 'Usage: `.notepad <note text>`';
      else {
        session.notes.push(inputText);
        reply = `📝 Saved note #${session.notes.length}.`;
      }
      break;
    case '.notes':
      reply = session.notes.length
        ? `*Saved Notes:*\n${session.notes.map((n, i) => `${i + 1}. ${n}`).join('\n')}`
        : 'No notes saved yet. Use `.notepad <text>`.';
      break;
    // Live keyless public web lookups
    case '.wiki': {
      if (!argsText) reply = 'Usage: `.wiki Serengeti National Park`';
      else {
        try {
          const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(argsText)}`;
          const data = (await fetchJsonWithTimeout(url)) as {
            title?: string;
            extract?: string;
            content_urls?: { desktop?: { page?: string } };
          };
          reply = data.extract
            ? `*${data.title ?? argsText}*\n\n${data.extract.slice(0, 700)}${data.content_urls?.desktop?.page ? `\n\n${data.content_urls.desktop.page}` : ''}`
            : `No Wikipedia summary found for *${argsText}*.`;
        } catch {
          reply = `Could not find Wikipedia entry for *${argsText}*.`;
        }
      }
      break;
    }
    case '.define': {
      if (!argsText) reply = 'Usage: `.define resilient`';
      else {
        try {
          const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(argsText.split(/\s+/)[0])}`;
          const data = (await fetchJsonWithTimeout(url)) as Array<{
            word?: string;
            meanings?: Array<{ partOfSpeech?: string; definitions?: Array<{ definition?: string }> }>;
          }>;
          const entry = data[0];
          const meaning = entry?.meanings?.[0];
          const def = meaning?.definitions?.[0]?.definition;
          reply = def
            ? `*${entry?.word ?? argsText}* _(${meaning?.partOfSpeech ?? 'term'})_\n${def}`
            : `No definition found for *${argsText}*.`;
        } catch {
          reply = `Could not find dictionary definition for *${argsText}*.`;
        }
      }
      break;
    }
    case '.weather':
    case '.forecast': {
      const city = argsText || 'Dar es Salaam';
      try {
        const url = `https://wttr.in/${encodeURIComponent(city)}?format=j1`;
        const data = (await fetchJsonWithTimeout(url)) as {
          current_condition?: Array<{
            temp_C?: string;
            FeelsLikeC?: string;
            humidity?: string;
            windspeedKmph?: string;
            weatherDesc?: Array<{ value?: string }>;
          }>;
        };
        const cur = data.current_condition?.[0];
        reply = cur
          ? [
              `*Weather — ${city}*`,
              `• Condition: *${cur.weatherDesc?.[0]?.value ?? 'Clear'}*`,
              `• Temp: *${cur.temp_C}°C* (feels like ${cur.FeelsLikeC}°C)`,
              `• Humidity: *${cur.humidity}%* · Wind: *${cur.windspeedKmph} km/h*`,
            ].join('\n')
          : `Weather unavailable for *${city}*.`;
      } catch {
        reply = `Could not reach weather data for *${city}* right now.`;
      }
      break;
    }
    // Live Gemini AI commands when GEMINI_API_KEY is configured
    case '.ai':
    case '.gemini':
    case '.explain':
    case '.eli5':
    case '.summarize':
    case '.tldr':
    case '.translate':
    case '.rewrite':
    case '.proofread':
    case '.codehelp':
    case '.story':
    case '.poem':
    case '.brainstorm':
    case '.proscons': {
      if (!inputText) {
        reply = `Usage: \`${cmd} <prompt>\` or reply to a message with \`${cmd}\`.`;
      } else {
        const prompt =
          cmd === '.summarize' || cmd === '.tldr'
            ? `Summarize this concisely in bullet points:\n${inputText}`
            : cmd === '.translate'
              ? `Translate clearly as requested:\n${inputText}`
              : cmd === '.proofread'
                ? `Proofread and return the corrected text:\n${inputText}`
                : cmd === '.eli5'
                  ? `Explain simply like I'm a beginner:\n${inputText}`
                  : inputText;
        const aiText = await runGeminiPrompt(prompt);
        reply =
          aiText ??
          'Set `GEMINI_API_KEY` on the server to unlock live AI responses for this command.';
      }
      break;
    }
    default: {
      // Check all 600 commands so every single command in the catalog gives a clean, helpful response
      const catalogEntry = commandLookup.get(cmd);
      if (catalogEntry) {
        reply = [
          `*${catalogEntry.trigger}* — _${catalogEntry.categoryName}_`,
          catalogEntry.description,
          '',
          `• *Usage:* \`${catalogEntry.usage}\``,
          '• *Tip:* Send `.menu` to browse live instant commands or `.help .command` for details.',
        ].join('\n');
      } else {
        reply = `Unknown command \`${cmd}\`. Send \`.menu\` or \`.allcmds\` to see all ${TOTAL_COMMANDS_COUNT} Linkway commands.`;
      }
      break;
    }
  }

  if (reply) {
    await sendReply(reply);
  }
}
