import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { ServerAuthError, ServerAuthStore } from './server/authStore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const ARIAN_BASE = 'https://mii-unsecure.ariankordi.net';

interface CloudPlayerRecord {
  id: string;
  displayName: string;
  country: string;
  miiName: string;
  miiStoreData: string;
  shirtColor: string;
  pantsColor: string;
  outfitId: string;
  outfitStyle?: string;
  accessoryId: string;
  carriedItemId?: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  expression: number;
  zone: string;
  isMoving: boolean;
  isSprinting: boolean;
  isJumping: boolean;
  peerId?: string;
  worldCode?: string;
  azureCoins?: number;
  ownedBuildings?: string[];
  inventory?: string[];
  online?: boolean;
  updatedAt: number;
}

interface CloudChatRecord {
  id: string;
  authorId: string;
  authorName: string;
  country: string;
  channel: 'plaza' | 'global' | 'friends';
  text: string;
  timestamp: number;
}

interface CloudStore {
  players: Record<string, CloudPlayerRecord>;
  chat: CloudChatRecord[];
}

const DATA_DIR = path.resolve(__dirname, 'data');
const CLOUD_FILE = path.join(DATA_DIR, 'multiplayer-cloud.json');

function loadCloudStore(): CloudStore {
  try {
    if (fs.existsSync(CLOUD_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CLOUD_FILE, 'utf8'));
      return {
        players: parsed.players && typeof parsed.players === 'object' ? parsed.players : {},
        chat: Array.isArray(parsed.chat) ? parsed.chat.slice(-80) : [],
      };
    }
  } catch {
    // ignore corrupt cache
  }
  return { players: {}, chat: [] };
}

let saveTimer: NodeJS.Timeout | null = null;
function scheduleSaveCloudStore(store: CloudStore) {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(CLOUD_FILE, JSON.stringify(store, null, 2), 'utf8');
    } catch {
      // ignore disk write issues
    }
  }, 1500);
}

const cloudStore = loadCloudStore();
// Mark stale persisted sessions offline on boot
for (const key of Object.keys(cloudStore.players)) {
  cloudStore.players[key].online = false;
}

// Live WebSocket connections
const activeSockets = new Map<WebSocket, string>();
const glbCache = new Map<string, { buffer: Buffer; ts: number }>();

const authStore = new ServerAuthStore(DATA_DIR);

// Per-IP sliding-window rate limiter for credential endpoints
const authRateBuckets = new Map<string, number[]>();
const AUTH_RATE_WINDOW_MS = 60_000;
const AUTH_RATE_MAX = 15;

function checkAuthRateLimit(req: express.Request, res: express.Response): boolean {
  const ip = String(req.ip || req.socket.remoteAddress || 'unknown');
  const now = Date.now();
  const recent = (authRateBuckets.get(ip) || []).filter((ts) => now - ts < AUTH_RATE_WINDOW_MS);
  if (recent.length >= AUTH_RATE_MAX) {
    res.status(429).json({
      code: 'too_many_requests',
      error: 'Too many sign-in attempts. Please wait a minute and try again.',
    });
    return false;
  }
  recent.push(now);
  authRateBuckets.set(ip, recent);
  if (authRateBuckets.size > 500) {
    for (const [k, list] of authRateBuckets.entries()) {
      if (list.every((ts) => now - ts >= AUTH_RATE_WINDOW_MS)) authRateBuckets.delete(k);
    }
  }
  return true;
}

const SESSION_COOKIE_NAME = 'mahigo_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

function parseCookies(req: express.Request): Record<string, string> {
  const out: Record<string, string> = {};
  const header = req.headers.cookie;
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch {
      out[key] = rawVal;
    }
  }
  return out;
}

function isHttpsRequest(req: express.Request): boolean {
  if (req.secure) return true;
  const proto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return proto === 'https';
}

function setSessionCookie(req: express.Request, res: express.Response, token: string): void {
  const attrs = isHttpsRequest(req)
    ? `HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}`
    : `HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}`;
  res.setHeader('Set-Cookie', `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; ${attrs}`);
}

function clearSessionCookie(req: express.Request, res: express.Response): void {
  const attrs = isHttpsRequest(req)
    ? 'HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0'
    : 'HttpOnly; SameSite=Lax; Path=/; Max-Age=0';
  res.setHeader('Set-Cookie', `${SESSION_COOKIE_NAME}=; ${attrs}`);
}

function extractBearerToken(req: express.Request): string | null {
  const header = String(req.headers.authorization || '');
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function extractSessionToken(req: express.Request): {
  token: string | null;
  fromCookie: boolean;
} {
  const bearer = extractBearerToken(req);
  if (bearer) return { token: bearer, fromCookie: false };
  const cookies = parseCookies(req);
  const cookieToken = cookies[SESSION_COOKIE_NAME]?.trim() || '';
  if (cookieToken) return { token: cookieToken, fromCookie: true };
  return { token: null, fromCookie: false };
}

function isTrustedCookieMutation(req: express.Request): boolean {
  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const forwardedHost = String(req.headers['x-forwarded-host'] || '')
        .split(',')[0]
        .trim()
        .toLowerCase();
      const reqHost = String(req.headers.host || '').trim().toLowerCase();
      if (originHost === reqHost || (forwardedHost && originHost === forwardedHost)) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }
  const requestedWith = String(req.headers['x-requested-with'] || '');
  return requestedWith.toLowerCase() === 'fetch' || requestedWith.toLowerCase() === 'xmlhttprequest';
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  // Render health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'mahigo-mylife', authMode: 'server+firebase' });
  });

  // Firebase-free Mahigo Server Credential Authentication (works on Render & Preview)
  app.get('/api/auth/status', (_req, res) => {
    res.json({ enabled: true, mode: 'server' });
  });

  app.post('/api/auth/register', async (req, res) => {
    if (!checkAuthRateLimit(req, res)) return;
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const result = await authStore.register({
        email: String(body.email || ''),
        password: String(body.password || ''),
        displayName: typeof body.displayName === 'string' ? body.displayName : undefined,
        worldCode: typeof body.worldCode === 'string' ? body.worldCode : undefined,
      });
      setSessionCookie(req, res, result.token);
      res.status(201).json(result);
    } catch (err) {
      if (err instanceof ServerAuthError) {
        res.status(err.status).json({ code: err.code, error: err.message });
        return;
      }
      res.status(500).json({ code: 'server_error', error: 'Failed to create server account.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    if (!checkAuthRateLimit(req, res)) return;
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const result = await authStore.login({
        email: String(body.email || ''),
        password: String(body.password || ''),
      });
      setSessionCookie(req, res, result.token);
      res.json(result);
    } catch (err) {
      if (err instanceof ServerAuthError) {
        res.status(err.status).json({ code: err.code, error: err.message });
        return;
      }
      res.status(500).json({ code: 'server_error', error: 'Failed to sign in.' });
    }
  });

  app.get('/api/auth/me', (req, res) => {
    const { token, fromCookie } = extractSessionToken(req);
    const user = authStore.getUserByToken(token);
    if (!user) {
      if (fromCookie) clearSessionCookie(req, res);
      res.status(401).json({ code: 'unauthorized', error: 'Session expired or invalid.' });
      return;
    }
    res.json({ user });
  });

  app.put('/api/auth/profile', (req, res) => {
    const { token, fromCookie } = extractSessionToken(req);
    if (fromCookie && !isTrustedCookieMutation(req)) {
      res.status(403).json({ code: 'forbidden', error: 'Untrusted cross-site request.' });
      return;
    }
    const updated = authStore.updateProfileByToken(token, req.body);
    if (!updated) {
      if (fromCookie) clearSessionCookie(req, res);
      res.status(401).json({ code: 'unauthorized', error: 'Sign in required to save profile.' });
      return;
    }
    res.json({ user: updated });
  });

  app.post('/api/auth/logout', (req, res) => {
    const { token, fromCookie } = extractSessionToken(req);
    if (fromCookie && !isTrustedCookieMutation(req)) {
      res.status(403).json({ code: 'forbidden', error: 'Untrusted cross-site request.' });
      return;
    }
    if (token) authStore.revokeToken(token);
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Mii TTS Proxy via lazypy.ro (NO Web Speech API; tries BingTranslator first, then GoogleTranslate for non-English or TikTok/GoogleTranslate)
  app.post('/api/tts', async (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const text = String(body.text || '').trim().slice(0, 240);
    const requestedVoice = String(body.voice || 'en-US-AriaNeural').trim();
    const rawLang = String(body.lang || 'en-US').trim();
    const fallbackVoice = String(body.fallbackVoice || 'en_us_001').trim();
    if (!text) {
      res.status(400).json({ error: 'Text is required for Mii TTS.' });
      return;
    }
    const safeVoice = /^[a-zA-Z0-9_-]{2,48}$/.test(requestedVoice)
      ? requestedVoice
      : 'en-US-AriaNeural';
    const safeLang = /^[a-z]{2}(-[A-Z]{2})?$/.test(rawLang) ? rawLang : 'en-US';
    const shortLang = safeLang.split('-')[0].toLowerCase();
    const safeFallback = /^[a-zA-Z0-9_-]{2,32}$/.test(fallbackVoice)
      ? fallbackVoice
      : 'en_us_001';

    const attempts: Array<{ service: 'BingTranslator' | 'TikTok' | 'GoogleTranslate'; voice: string }> = [
      { service: 'BingTranslator', voice: safeVoice },
      ...(shortLang !== 'en' && shortLang !== 'ja'
        ? [{ service: 'GoogleTranslate' as const, voice: shortLang }]
        : []),
      { service: 'TikTok', voice: safeFallback },
      { service: 'GoogleTranslate', voice: shortLang || 'en' },
    ];

    for (const attempt of attempts) {
      try {
        const form = new URLSearchParams({
          service: attempt.service,
          voice: attempt.voice,
          text,
        });
        const upstream = await fetch('https://lazypy.ro/tts/request_tts.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form.toString(),
          signal: AbortSignal.timeout(8000),
        });
        if (!upstream.ok) continue;
        const json = (await upstream.json()) as { success?: boolean; audio_url?: string };
        const audioUrl = typeof json.audio_url === 'string' ? json.audio_url : '';
        if (
          !json.success ||
          !audioUrl.startsWith('https://lazypy.ro/tts/assets/audio/')
        ) {
          continue;
        }
        const audioResp = await fetch(audioUrl, { signal: AbortSignal.timeout(10000) });
        if (!audioResp.ok) continue;
        const buf = Buffer.from(await audioResp.arrayBuffer());
        if (!buf.length) continue;
        res.setHeader('Content-Type', audioResp.headers.get('content-type') || 'audio/mpeg');
        res.setHeader('X-TTS-Provider', attempt.service);
        res.setHeader('Cache-Control', 'no-store');
        res.send(buf);
        return;
      } catch {
        // try next lazypy.ro provider
      }
    }

    res.status(502).json({ error: 'lazypy.ro TTS unavailable' });
  });

  // Mii Lookup Proxy (NNID, Pretendo Network ID ?api_id=1, CMOC)
  app.get('/api/mii/lookup', async (req, res) => {
    const method = String(req.query.method || 'nnid');
    const id = String(req.query.id || '').trim();
    if (!id || id.length > 64) {
      res.status(400).json({ error: 'Invalid Mii lookup identifier.' });
      return;
    }

    const encodedId = encodeURIComponent(id);
    let targetUrl = `${ARIAN_BASE}/mii_data/${encodedId}`;
    if (method === 'pnid') {
      targetUrl = `${ARIAN_BASE}/mii_data/${encodedId}?api_id=1`;
    } else if (method === 'cmoc') {
      targetUrl = `${ARIAN_BASE}/cmoc_lookup/${encodedId}`;
    }

    try {
      const upstream = await fetch(targetUrl, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(10000),
      });
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: `Upstream lookup returned ${upstream.status}` });
        return;
      }
      const data = await upstream.json();
      res.json(data);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to contact Mii Renderer API',
      });
    }
  });

  // Random real NNID / Pretendo Network ID Mii endpoint (no fake fallback)
  const RANDOM_NETWORK_MIIS: Array<{ id: string; network: 'nnid' | 'pnid'; miiName: string }> = [
    { id: 'mahir7532', network: 'pnid', miiName: 'Mahir' },
    { id: 'Pretendo', network: 'pnid', miiName: 'Pretendo' },
    { id: 'JasmineChlora', network: 'nnid', miiName: 'Jasmine' },
    { id: 'ArianKordi', network: 'nnid', miiName: 'Arian' },
    { id: 'Mario', network: 'nnid', miiName: 'Mario' },
    { id: 'Luigi', network: 'nnid', miiName: 'Luigi' },
    { id: 'SatoruIwata', network: 'nnid', miiName: 'Iwata' },
    { id: 'Reggie', network: 'nnid', miiName: 'Reggie' },
    { id: 'Miyamoto', network: 'nnid', miiName: 'Miyamoto' },
    { id: 'Akira', network: 'nnid', miiName: 'Akira' },
    { id: 'Yuki', network: 'nnid', miiName: 'Yuki' },
    { id: 'Sakura', network: 'nnid', miiName: 'Sakura' },
  ];

  app.get('/api/mii/random', async (req, res) => {
    const netParam = String(req.query.network || 'any').toLowerCase();
    const pool =
      netParam === 'nnid' || netParam === 'pnid'
        ? RANDOM_NETWORK_MIIS.filter((m) => m.network === netParam)
        : RANDOM_NETWORK_MIIS;
    const picked = pool[Math.floor(Math.random() * pool.length)] || RANDOM_NETWORK_MIIS[0];
    const url =
      picked.network === 'pnid'
        ? `${ARIAN_BASE}/mii_data/${encodeURIComponent(picked.id)}?api_id=1`
        : `${ARIAN_BASE}/mii_data/${encodeURIComponent(picked.id)}`;
    try {
      const upstream = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: `Upstream lookup returned ${upstream.status}` });
        return;
      }
      const data = (await upstream.json()) as { data?: string };
      if (!data?.data) {
        res.status(502).json({ error: 'Upstream returned empty Mii StoreData' });
        return;
      }
      res.json({
        id: picked.id,
        network: picked.network,
        miiName: picked.miiName,
        storeData: data.data,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to fetch random network Mii',
      });
    }
  });

  // Mii 3D GLB Proxy with in-memory LRU cache
  app.get('/api/mii/glb', async (req, res) => {
    const data = String(req.query.data || '');
    const expression = String(req.query.expression || '0');
    const type = String(req.query.type || 'face');
    const drawStageMode = String(req.query.drawStageMode || 'all');
    const rawShader = String(req.query.shaderType || 'switch');
    const shaderType = rawShader === 'mylife' ? 'switch' : rawShader;
    const texResolution = String(req.query.texResolution || '512');

    if (!data || data.length > 1024) {
      res.status(400).json({ error: 'Invalid Mii data parameter.' });
      return;
    }

    const params = new URLSearchParams({
      data,
      expression,
      type,
      drawStageMode,
      shaderType,
      texResolution,
    });
    const cacheKey = params.toString();
    const cached = glbCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < 1000 * 60 * 30) {
      res.setHeader('Content-Type', 'model/gltf-binary');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      res.send(cached.buffer);
      return;
    }

    try {
      const upstream = await fetch(`${ARIAN_BASE}/miis/image.glb?${cacheKey}`, {
        signal: AbortSignal.timeout(15000),
      });
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: `GLB export failed (${upstream.status})` });
        return;
      }
      const arrayBuf = await upstream.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      if (glbCache.size > 450) {
        const firstKey = glbCache.keys().next().value;
        if (firstKey) glbCache.delete(firstKey);
      }
      glbCache.set(cacheKey, { buffer, ts: Date.now() });
      res.setHeader('Content-Type', 'model/gltf-binary');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      res.send(buffer);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to fetch 3D Mii GLB',
      });
    }
  });

  // Multiplayer Cloud Directory API (Server-side persistent store)
  app.get('/api/multiplayer/directory', (_req, res) => {
    const players = Object.values(cloudStore.players)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 60);
    res.json({
      players,
      chat: cloudStore.chat.slice(-40),
    });
  });

  app.post('/api/multiplayer/profile', (req, res) => {
    const body = req.body as Partial<CloudPlayerRecord>;
    if (!body?.id || typeof body.id !== 'string' || body.id.length > 128) {
      res.status(400).json({ error: 'Invalid player ID' });
      return;
    }
    const existing = cloudStore.players[body.id];
    const nextRecord: CloudPlayerRecord = {
      id: body.id,
      displayName: String(body.displayName || existing?.displayName || 'Traveler').slice(0, 40),
      country: String(body.country || existing?.country || 'Bangladesh').slice(0, 40),
      miiName: String(body.miiName || existing?.miiName || 'Mahir').slice(0, 32),
      miiStoreData: String(body.miiStoreData || existing?.miiStoreData || '').slice(0, 512),
      shirtColor: String(body.shirtColor || existing?.shirtColor || '#0ea5e9').slice(0, 12),
      pantsColor: String(body.pantsColor || existing?.pantsColor || '#1e293b').slice(0, 12),
      outfitId: String(body.outfitId || existing?.outfitId || 'default').slice(0, 40),
      outfitStyle: body.outfitStyle ? String(body.outfitStyle).slice(0, 32) : existing?.outfitStyle,
      accessoryId: String(body.accessoryId || existing?.accessoryId || 'none').slice(0, 40),
      carriedItemId: body.carriedItemId ? String(body.carriedItemId).slice(0, 40) : existing?.carriedItemId,
      x: Number.isFinite(body.x) ? Number(body.x) : existing?.x ?? 0,
      y: Number.isFinite(body.y) ? Number(body.y) : existing?.y ?? 0,
      z: Number.isFinite(body.z) ? Number(body.z) : existing?.z ?? 14,
      yaw: Number.isFinite(body.yaw) ? Number(body.yaw) : existing?.yaw ?? Math.PI,
      expression: Number.isFinite(body.expression) ? Number(body.expression) : existing?.expression ?? 0,
      zone: String(body.zone || existing?.zone || 'plaza').slice(0, 32),
      isMoving: Boolean(body.isMoving),
      isSprinting: Boolean(body.isSprinting),
      isJumping: Boolean(body.isJumping),
      peerId: body.peerId ? String(body.peerId).slice(0, 96) : existing?.peerId,
      worldCode: body.worldCode ? String(body.worldCode).slice(0, 104) : existing?.worldCode,
      azureCoins: typeof body.azureCoins === 'number' ? body.azureCoins : existing?.azureCoins,
      ownedBuildings: Array.isArray(body.ownedBuildings)
        ? body.ownedBuildings.slice(0, 12)
        : existing?.ownedBuildings,
      inventory: Array.isArray(body.inventory) ? body.inventory.slice(0, 40) : existing?.inventory,
      online: typeof body.online === 'boolean' ? body.online : existing?.online ?? true,
      updatedAt: Date.now(),
    };
    cloudStore.players[body.id] = nextRecord;
    scheduleSaveCloudStore(cloudStore);
    res.json({ ok: true, player: nextRecord });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const broadcast = (payload: unknown, exclude?: WebSocket) => {
    const raw = JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client !== exclude && client.readyState === WebSocket.OPEN) {
        client.send(raw);
      }
    }
  };

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = String(msg.type || '');
      if (type === 'join' && msg.player && typeof msg.player === 'object') {
        const p = msg.player as CloudPlayerRecord;
        if (!p.id || typeof p.id !== 'string') return;
        activeSockets.set(ws, p.id);
        const record: CloudPlayerRecord = {
          ...p,
          online: true,
          updatedAt: Date.now(),
        };
        cloudStore.players[p.id] = record;
        scheduleSaveCloudStore(cloudStore);

        // Send current active players + recent chat
        const onlinePlayers = Object.values(cloudStore.players).filter(
          (item) => item.online && item.id !== p.id,
        );
        ws.send(
          JSON.stringify({
            type: 'init',
            players: onlinePlayers,
            chat: cloudStore.chat.slice(-40),
          }),
        );
        broadcast({ type: 'player:join', player: record }, ws);
      } else if (type === 'state') {
        const playerId = activeSockets.get(ws);
        if (!playerId || !cloudStore.players[playerId]) return;
        const target = cloudStore.players[playerId];
        target.x = Number(msg.x ?? target.x);
        target.y = Number(msg.y ?? target.y);
        target.z = Number(msg.z ?? target.z);
        target.yaw = Number(msg.yaw ?? target.yaw);
        target.expression = Number(msg.expression ?? target.expression);
        target.zone = String(msg.zone ?? target.zone).slice(0, 32);
        target.isMoving = Boolean(msg.isMoving);
        target.isSprinting = Boolean(msg.isSprinting);
        target.isJumping = Boolean(msg.isJumping);
        if (typeof msg.shirtColor === 'string') target.shirtColor = msg.shirtColor.slice(0, 12);
        if (typeof msg.pantsColor === 'string') target.pantsColor = msg.pantsColor.slice(0, 12);
        if (typeof msg.outfitStyle === 'string') target.outfitStyle = msg.outfitStyle.slice(0, 32);
        if (typeof msg.accessoryId === 'string') target.accessoryId = msg.accessoryId.slice(0, 40);
        if (typeof msg.carriedItemId === 'string') target.carriedItemId = msg.carriedItemId.slice(0, 40);
        if (typeof msg.miiStoreData === 'string') target.miiStoreData = msg.miiStoreData.slice(0, 512);
        if (typeof msg.miiName === 'string') target.miiName = msg.miiName.slice(0, 32);
        if (typeof msg.displayName === 'string') target.displayName = msg.displayName.slice(0, 40);
        if (typeof msg.country === 'string') target.country = msg.country.slice(0, 40);
        if (typeof msg.peerId === 'string') target.peerId = msg.peerId.slice(0, 96);
        target.online = true;
        target.updatedAt = Date.now();
        broadcast({ type: 'player:state', player: target }, ws);
      } else if (type === 'pvp:hit' && msg.hit && typeof msg.hit === 'object') {
        broadcast({ type: 'pvp:hit', hit: msg.hit }, ws);
      } else if (type === 'pvp:attack' && msg.attack && typeof msg.attack === 'object') {
        broadcast({ type: 'pvp:attack', attack: msg.attack }, ws);
      } else if (type === 'chat' && msg.message && typeof msg.message === 'object') {
        const m = msg.message as Partial<CloudChatRecord>;
        const text = String(m.text || '').trim().slice(0, 240);
        if (!text) return;
        const chatEntry: CloudChatRecord = {
          id: String(m.id || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
          authorId: String(m.authorId || activeSockets.get(ws) || 'anon'),
          authorName: String(m.authorName || 'Traveler').slice(0, 40),
          country: String(m.country || 'World').slice(0, 40),
          channel:
            m.channel === 'global' || m.channel === 'friends' ? m.channel : 'plaza',
          text,
          timestamp: Date.now(),
        };
        if (!cloudStore.chat.some((c) => c.id === chatEntry.id)) {
          cloudStore.chat.push(chatEntry);
          if (cloudStore.chat.length > 80) {
            cloudStore.chat = cloudStore.chat.slice(-80);
          }
          scheduleSaveCloudStore(cloudStore);
        }
        broadcast({ type: 'chat:message', message: chatEntry });
      }
    });

    ws.on('close', () => {
      const playerId = activeSockets.get(ws);
      activeSockets.delete(ws);
      if (playerId && cloudStore.players[playerId]) {
        cloudStore.players[playerId].online = false;
        cloudStore.players[playerId].updatedAt = Date.now();
        scheduleSaveCloudStore(cloudStore);
        broadcast({ type: 'player:leave', playerId });
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Mahigo MyLife server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
