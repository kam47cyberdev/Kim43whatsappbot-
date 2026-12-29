import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import pino from 'pino';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
  type WASocket,
} from '@whiskeysockets/baileys';
import {
  buildFullCommandsChunks,
  buildWelcomeCaption,
  executeBotCommand,
  extractMessageText,
  maskPhone,
  type CommandSessionContext,
} from './server-commands.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const SESSIONS_BASE = path.resolve(process.cwd(), '.wa-sessions');
const BOT_AVATAR_FILE = path.resolve(
  process.cwd(),
  'public/assets/aistudio/image_9cf972a8_364b3f89.jpg',
);
const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const E164_DIGITS_REGEX = /^\d{7,15}$/;
const MAX_ACTIVE_SESSIONS = 100;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 12;
const PAIRING_CODE_TTL_MS = 120_000;
const FALLBACK_WA_VERSION: [number, number, number] = [2, 3000, 1060740457];

type SessionStatus = 'connecting' | 'pairing' | 'connected' | 'closed' | 'error';

interface ManagedSession extends CommandSessionContext {
  status: SessionStatus;
  pairingCode: string | null;
  expiresAt: number;
  lastError: string | null;
  welcomeSent: boolean;
  socket: WASocket | null;
  cleanupTimer: NodeJS.Timeout | null;
  presenceTimer: NodeJS.Timeout | null;
  reconnectTimer: NodeJS.Timeout | null;
  reconnectAttempts: number;
  sessionDir: string;
  sentMessageIds: Set<string>;
}

const sessions = new Map<string, ManagedSession>();
const ipRequestLog = new Map<string, number[]>();

function ensureSessionsBase() {
  if (!fs.existsSync(SESSIONS_BASE)) {
    fs.mkdirSync(SESSIONS_BASE, { recursive: true, mode: 0o700 });
  }
}

function getSafeSessionDir(sessionId: string): string {
  const resolved = path.resolve(SESSIONS_BASE, sessionId);
  if (!resolved.startsWith(SESSIONS_BASE + path.sep)) {
    throw new Error('Invalid session path');
  }
  return resolved;
}

function removeSessionDir(sessionDir: string) {
  try {
    if (sessionDir.startsWith(SESSIONS_BASE + path.sep) && fs.existsSync(sessionDir)) {
      fs.rmSync(sessionDir, { recursive: true, force: true });
    }
  } catch {
    // Best-effort cleanup
  }
}

function createEmptySession(
  id: string,
  phoneDigits: string,
  sessionDir: string,
  welcomeSent: boolean,
): ManagedSession {
  return {
    id,
    phoneDigits,
    status: 'connecting',
    pairingCode: null,
    connectedAt: null,
    expiresAt: Date.now() + PAIRING_CODE_TTL_MS,
    lastError: null,
    messagesHandled: 0,
    welcomeSent,
    socket: null,
    cleanupTimer: null,
    presenceTimer: null,
    reconnectTimer: null,
    reconnectAttempts: 0,
    sessionDir,
    sentMessageIds: new Set(),
    afkNote: null,
    birthdays: [],
    pinboard: [],
    quotebook: [],
    checkins: [],
    suggestions: [],
    todos: [],
    notes: [],
    alwaysOnline: true,
    autoRead: true,
  };
}

function countConnectedSessions(): number {
  let count = 0;
  for (const session of sessions.values()) {
    if (session.status === 'connected') count += 1;
  }
  return count;
}

function rememberSentId(session: ManagedSession, id: string | undefined) {
  if (!id) return;
  session.sentMessageIds.add(id);
  if (session.sentMessageIds.size > 400) {
    const oldest = session.sentMessageIds.values().next().value;
    if (oldest) session.sentMessageIds.delete(oldest);
  }
}

function stopSessionTimers(session: ManagedSession) {
  if (session.cleanupTimer) {
    clearTimeout(session.cleanupTimer);
    session.cleanupTimer = null;
  }
  if (session.presenceTimer) {
    clearInterval(session.presenceTimer);
    session.presenceTimer = null;
  }
  if (session.reconnectTimer) {
    clearTimeout(session.reconnectTimer);
    session.reconnectTimer = null;
  }
}

function startPresenceHeartbeat(session: ManagedSession, sock: WASocket) {
  if (session.presenceTimer) {
    clearInterval(session.presenceTimer);
    session.presenceTimer = null;
  }

  const sendAvailable = () => {
    if (!session.alwaysOnline || session.status !== 'connected') return;
    sock.sendPresenceUpdate('available').catch(() => {
      // Ignore transient heartbeat errors; reconnect handler covers drops
    });
  };

  sendAvailable();
  session.presenceTimer = setInterval(sendAvailable, 45_000);
}

function scheduleReconnect(session: ManagedSession) {
  if (!sessions.has(session.id) || session.reconnectTimer) return;
  const delays = [2_000, 4_000, 8_000, 15_000, 30_000];
  const delayMs = delays[Math.min(session.reconnectAttempts, delays.length - 1)];
  session.reconnectAttempts += 1;

  session.reconnectTimer = setTimeout(async () => {
    session.reconnectTimer = null;
    if (!sessions.has(session.id)) return;
    try {
      await createAndAttachSocket(session);
    } catch {
      scheduleReconnect(session);
    }
  }, delayMs);
}

function destroySession(sessionId: string, deleteAuthFiles: boolean) {
  const existing = sessions.get(sessionId);
  if (!existing) return;
  stopSessionTimers(existing);
  if (existing.socket) {
    try {
      existing.socket.ev.removeAllListeners('connection.update');
      existing.socket.ev.removeAllListeners('creds.update');
      existing.socket.ev.removeAllListeners('messages.upsert');
      existing.socket.end(undefined);
    } catch {
      // Ignore teardown errors
    }
    existing.socket = null;
  }
  if (deleteAuthFiles) {
    removeSessionDir(existing.sessionDir);
  }
  sessions.delete(sessionId);
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (ipRequestLog.get(ip) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS,
  );
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    ipRequestLog.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  ipRequestLog.set(ip, timestamps);
  return false;
}

async function sendConnectionWelcome(sock: WASocket, session: ManagedSession) {
  if (session.welcomeSent || !sock.user?.id) return;
  session.welcomeSent = true;
  const selfJid = sock.user.id.replace(/:\d+@/, '@');
  const caption = buildWelcomeCaption(maskPhone(session.phoneDigits));

  try {
    if (fs.existsSync(BOT_AVATAR_FILE)) {
      const imageBuffer = fs.readFileSync(BOT_AVATAR_FILE);
      const sent = await sock.sendMessage(selfJid, {
        image: imageBuffer,
        caption,
      });
      rememberSentId(session, sent?.key?.id ?? undefined);
    } else {
      const sent = await sock.sendMessage(selfJid, { text: caption });
      rememberSentId(session, sent?.key?.id ?? undefined);
    }
  } catch {
    try {
      const sent = await sock.sendMessage(selfJid, { text: caption });
      rememberSentId(session, sent?.key?.id ?? undefined);
    } catch {
      return;
    }
  }

  const commandChunks = buildFullCommandsChunks();
  for (let i = 0; i < commandChunks.length; i += 1) {
    try {
      await new Promise((resolve) => setTimeout(resolve, 450));
      const suffix =
        commandChunks.length > 1
          ? `\n\n_Directory Part ${i + 1} of ${commandChunks.length} · Linkway Bot_`
          : '';
      const sent = await sock.sendMessage(selfJid, { text: commandChunks[i] + suffix });
      rememberSentId(session, sent?.key?.id ?? undefined);
    } catch {
      // Non-fatal
    }
  }
}

async function createAndAttachSocket(session: ManagedSession) {
  const { state, saveCreds } = await useMultiFileAuthState(session.sessionDir);
  const { version } = await fetchLatestBaileysVersion().catch(() => ({
    version: FALLBACK_WA_VERSION,
  }));

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    browser: Browsers.ubuntu('Chrome'),
    printQRInTerminal: false,
    connectTimeoutMs: 25_000,
    keepAliveIntervalMs: 25_000,
    retryRequestDelayMs: 2_000,
    syncFullHistory: false,
    markOnlineOnConnect: true,
    defaultQueryTimeoutMs: 30_000,
  });

  session.socket = sock;
  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect } = update;

    if (connection === 'open') {
      session.status = 'connected';
      session.connectedAt = session.connectedAt ?? Date.now();
      session.pairingCode = null;
      session.lastError = null;
      session.reconnectAttempts = 0;
      if (sock.user?.id) {
        const jidDigits = sock.user.id.split(':')[0].split('@')[0].replace(/\D/g, '');
        if (jidDigits) session.phoneDigits = jidDigits;
      }
      if (session.cleanupTimer) {
        clearTimeout(session.cleanupTimer);
        session.cleanupTimer = null;
      }
      if (session.reconnectTimer) {
        clearTimeout(session.reconnectTimer);
        session.reconnectTimer = null;
      }

      // Keep the linked bot permanently marked online even when the phone is offline
      startPresenceHeartbeat(session, sock);
      void sendConnectionWelcome(sock, session);
      return;
    }

    if (connection === 'close') {
      if (session.presenceTimer) {
        clearInterval(session.presenceTimer);
        session.presenceTimer = null;
      }

      const statusCode = (
        lastDisconnect?.error as { output?: { statusCode?: number } } | undefined
      )?.output?.statusCode;

      if (statusCode === DisconnectReason.loggedOut) {
        session.status = 'closed';
        session.lastError = 'Session was logged out from your phone.';
        destroySession(session.id, true);
        return;
      }

      if (statusCode === DisconnectReason.connectionReplaced) {
        session.status = 'closed';
        session.lastError = 'Session was replaced by another active connection.';
        destroySession(session.id, false);
        return;
      }

      const wasPaired = session.connectedAt !== null || state.creds.registered;
      const shouldReconnect =
        sessions.has(session.id) &&
        (statusCode === DisconnectReason.restartRequired || wasPaired);

      if (shouldReconnect) {
        try {
          sock.ev.removeAllListeners('connection.update');
          sock.ev.removeAllListeners('creds.update');
          sock.ev.removeAllListeners('messages.upsert');
          try {
            sock.end(undefined);
          } catch {
            // Ignore teardown errors
          }
        } catch {
          // Ignore
        }
        // Immediate quick restart after initial QR/code confirmation; backoff on drops
        if (statusCode === DisconnectReason.restartRequired) {
          session.reconnectAttempts = 0;
          await new Promise((resolve) => setTimeout(resolve, 500));
          createAndAttachSocket(session).catch(() => scheduleReconnect(session));
        } else {
          scheduleReconnect(session);
        }
        return;
      }

      if (session.status !== 'connected') {
        session.status = 'error';
        session.lastError =
          session.lastError ??
          'Connection to WhatsApp closed before pairing completed. Request a new code.';
      }
    }
  });

  sock.ev.on('messages.upsert', (event) => {
    // Handle both 'notify' and fresh 'append' events (critical for WhatsApp self-chat commands!)
    if (event.type !== 'notify' && event.type !== 'append') return;

    const nowSec = Math.floor(Date.now() / 1000);
    for (const msg of event.messages) {
      const msgId = msg.key?.id ?? undefined;
      if (msgId && session.sentMessageIds.has(msgId)) continue;

      const remoteJid = msg.key?.remoteJid;
      if (!remoteJid || remoteJid === 'status@broadcast') continue;

      // Ignore historical synced messages on 'append'
      if (event.type === 'append') {
        const tsNum =
          typeof msg.messageTimestamp === 'number'
            ? msg.messageTimestamp
            : Number(msg.messageTimestamp ?? 0);
        if (!tsNum || Math.abs(nowSec - tsNum) > 30) continue;
      }

      // Auto double-tick (delivery + read receipt) for incoming messages even when user phone is offline
      if (session.autoRead && !msg.key?.fromMe && event.type === 'notify') {
        sock.readMessages([msg.key]).catch(() => {
          // Non-fatal if WhatsApp rejects a receipt for a specific message type
        });
      }

      const text = extractMessageText(msg.message);
      if (!text.trim().startsWith('.')) continue;

      void executeBotCommand({
        sock,
        session,
        msg,
        remoteJid,
        rawText: text,
        recordSentId: (id) => rememberSentId(session, id),
        getActiveSessionsCount: countConnectedSessions,
      }).catch(() => {
        // Keep listener resilient on unexpected send errors
      });
    }
  });

  return sock;
}

function waitForSocketReady(sock: WASocket, timeoutMs = 15_000): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      sock.ev.off('connection.update', onUpdate);
      reject(new Error('WHATSAPP_TIMEOUT'));
    }, timeoutMs);

    const onUpdate = (update: { connection?: string; qr?: string }) => {
      if (settled) return;
      if (update.qr || update.connection === 'open') {
        settled = true;
        clearTimeout(timer);
        sock.ev.off('connection.update', onUpdate);
        resolve();
      } else if (update.connection === 'close') {
        settled = true;
        clearTimeout(timer);
        sock.ev.off('connection.update', onUpdate);
        reject(new Error('WHATSAPP_CLOSED'));
      }
    };

    sock.ev.on('connection.update', onUpdate);
  });
}

async function restoreExistingSessions() {
  ensureSessionsBase();
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(SESSIONS_BASE, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (!entry.isDirectory() || !UUID_V4_REGEX.test(entry.name)) continue;
    const sessionDir = getSafeSessionDir(entry.name);
    const credsPath = path.join(sessionDir, 'creds.json');
    if (!fs.existsSync(credsPath)) {
      removeSessionDir(sessionDir);
      continue;
    }

    let phoneDigits = '';
    try {
      const creds = JSON.parse(fs.readFileSync(credsPath, 'utf8')) as {
        registered?: boolean;
        me?: { id?: string };
      };
      if (!creds.registered || !creds.me?.id) {
        removeSessionDir(sessionDir);
        continue;
      }
      phoneDigits = creds.me.id.split(':')[0].split('@')[0].replace(/\D/g, '');
    } catch {
      removeSessionDir(sessionDir);
      continue;
    }

    const restored = createEmptySession(entry.name, phoneDigits, sessionDir, true);
    sessions.set(entry.name, restored);
    try {
      await createAndAttachSocket(restored);
      console.log(`Restored active WhatsApp session ${entry.name.slice(0, 8)}…`);
    } catch {
      scheduleReconnect(restored);
    }
  }
}

async function startServer() {
  ensureSessionsBase();

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Lightweight health endpoint for keep-alive / uptime monitors
  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      activeSessions: countConnectedSessions(),
      uptimeSec: Math.floor(process.uptime()),
    });
  });

  // Safe public summary: exposes only aggregate counts, never another user's sessionId or phone
  app.get('/api/pair/summary', (_req: Request, res: Response) => {
    res.json({ activeSessions: countConnectedSessions() });
  });

  app.post('/api/pair/request', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many pairing requests. Please wait a minute and try again.',
        code: 'RATE_LIMITED',
      });
      return;
    }

    const rawPhone = typeof req.body?.phoneNumber === 'string' ? req.body.phoneNumber : '';
    const digits = rawPhone.replace(/\D/g, '');
    if (!E164_DIGITS_REGEX.test(digits)) {
      res.status(400).json({
        error: 'Enter a valid WhatsApp phone number including country code (e.g., +255712345678).',
        code: 'INVALID_PHONE',
      });
      return;
    }

    // Only replace a previous UNPAIRED (pending/error) session from the same caller.
    // Never disconnect an already-connected WhatsApp bot when another user requests a code!
    const previousId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : '';
    if (previousId && UUID_V4_REGEX.test(previousId)) {
      const prev = sessions.get(previousId);
      if (prev && prev.status !== 'connected') {
        destroySession(previousId, true);
      }
    }

    if (sessions.size >= MAX_ACTIVE_SESSIONS) {
      res.status(503).json({
        error: 'Server is currently handling the maximum number of active sessions. Please try again shortly.',
        code: 'CAPACITY_REACHED',
      });
      return;
    }

    const sessionId = crypto.randomUUID();
    const sessionDir = getSafeSessionDir(sessionId);
    fs.mkdirSync(sessionDir, { recursive: true, mode: 0o700 });

    const session = createEmptySession(sessionId, digits, sessionDir, false);
    sessions.set(sessionId, session);

    session.cleanupTimer = setTimeout(() => {
      const current = sessions.get(sessionId);
      if (current && current.status !== 'connected') {
        destroySession(sessionId, true);
      }
    }, PAIRING_CODE_TTL_MS + 30_000);

    try {
      const sock = await createAndAttachSocket(session);
      await waitForSocketReady(sock, 15_000);
      await new Promise((resolve) => setTimeout(resolve, 400));

      const code = await sock.requestPairingCode(digits);
      const cleanCode = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase();

      session.pairingCode = cleanCode;
      session.status = 'pairing';
      session.expiresAt = Date.now() + PAIRING_CODE_TTL_MS;

      res.json({
        sessionId,
        pairingCode: cleanCode,
        expiresAt: session.expiresAt,
        phoneMasked: maskPhone(digits),
        status: session.status,
      });
    } catch {
      destroySession(sessionId, true);
      res.status(503).json({
        error:
          'Could not reach WhatsApp servers to issue a real pairing code from this host. Please try again in a moment.',
        code: 'WHATSAPP_UNREACHABLE',
      });
    }
  });

  app.get('/api/pair/status/:sessionId', (req: Request, res: Response) => {
    const { sessionId } = req.params;
    if (typeof sessionId !== 'string' || !UUID_V4_REGEX.test(sessionId)) {
      res.status(400).json({ error: 'Invalid session identifier.' });
      return;
    }

    const session = sessions.get(sessionId);
    if (!session) {
      res.status(404).json({ error: 'Session not found or expired.', status: 'closed' });
      return;
    }

    res.json({
      sessionId: session.id,
      status: session.status,
      phoneMasked: maskPhone(session.phoneDigits),
      pairingCode: session.pairingCode,
      connectedAt: session.connectedAt,
      expiresAt: session.expiresAt,
      messagesHandled: session.messagesHandled,
      lastError: session.lastError,
    });
  });

  app.post('/api/pair/logout/:sessionId', async (req: Request, res: Response) => {
    const { sessionId } = req.params;
    if (typeof sessionId !== 'string' || !UUID_V4_REGEX.test(sessionId)) {
      res.status(400).json({ error: 'Invalid session identifier.' });
      return;
    }

    const session = sessions.get(sessionId);
    if (!session) {
      res.json({ ok: true });
      return;
    }

    try {
      if (session.socket && session.status === 'connected') {
        await session.socket.logout();
      }
    } catch {
      // Proceed to cleanup even if socket already closed
    }

    destroySession(sessionId, true);
    res.json({ ok: true });
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Linkway server listening on http://localhost:${PORT}`);
    void restoreExistingSessions();
  });
}

startServer().catch((err) => {
  console.error('Failed to start Linkway server:', err);
  process.exit(1);
});
