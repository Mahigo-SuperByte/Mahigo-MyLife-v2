import type { PlayerAvatarConfig, PlayerProgress } from '../game/types';

export interface ServerAuthUser {
  uid: string;
  email: string;
  displayName: string;
  provider: 'server';
  worldCode?: string;
  avatar?: Partial<PlayerAvatarConfig>;
  progress?: Partial<PlayerProgress>;
  createdAt: number;
  updatedAt: number;
}

interface LocalAccountRecord {
  email: string;
  uid: string;
  displayName: string;
  saltHex: string;
  verifierHex: string;
  worldCode?: string;
  avatar?: Partial<PlayerAvatarConfig>;
  progress?: Partial<PlayerProgress>;
  createdAt: number;
  updatedAt: number;
}

const LOCAL_AUTH_DB_NAME = 'mahigo-local-auth-db';
const LOCAL_AUTH_STORE = 'accounts';
const PBKDF2_ITERATIONS = 100_000;

// Keep the Bearer session token strictly in memory (never in localStorage/sessionStorage).
let memoryBearerToken: string | null = null;

export function getServerAuthToken(): string | null {
  return memoryBearerToken;
}

export function clearServerAuthToken(): void {
  memoryBearerToken = null;
}

function makeAuthError(code: string, message: string): Error & { code: string } {
  const err = new Error(message) as Error & { code: string };
  err.code = code;
  return err;
}

function normalizeEmail(raw: string): string {
  return String(raw || '').trim().toLowerCase().slice(0, 160);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : '';
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqualHex(a: string, b: string): boolean {
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function derivePasswordVerifier(password: string, saltHex: string): Promise<string | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null;
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const saltBytes = hexToBytes(saltHex);
  const saltBuffer = new ArrayBuffer(saltBytes.byteLength);
  new Uint8Array(saltBuffer).set(saltBytes);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    256,
  );
  return bytesToHex(new Uint8Array(bits));
}

function openLocalAuthDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(LOCAL_AUTH_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(LOCAL_AUTH_STORE)) {
          db.createObjectStore(LOCAL_AUTH_STORE, { keyPath: 'email' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function getLocalAccount(email: string): Promise<LocalAccountRecord | null> {
  const db = await openLocalAuthDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(LOCAL_AUTH_STORE, 'readonly');
      const req = tx.objectStore(LOCAL_AUTH_STORE).get(normalizeEmail(email));
      req.onsuccess = () => resolve((req.result as LocalAccountRecord) || null);
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function saveLocalAccountVerifier(
  user: ServerAuthUser,
  password: string,
): Promise<void> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return;
  const db = await openLocalAuthDb();
  if (!db) return;
  const email = normalizeEmail(user.email);
  const existing = await new Promise<LocalAccountRecord | null>((resolve) => {
    try {
      const tx = db.transaction(LOCAL_AUTH_STORE, 'readonly');
      const req = tx.objectStore(LOCAL_AUTH_STORE).get(email);
      req.onsuccess = () => resolve((req.result as LocalAccountRecord) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const saltHex = bytesToHex(saltBytes);
  const verifierHex = await derivePasswordVerifier(password, saltHex);
  if (!verifierHex) {
    db.close();
    return;
  }
  const record: LocalAccountRecord = {
    email,
    uid: user.uid,
    displayName: user.displayName,
    saltHex,
    verifierHex,
    worldCode: user.worldCode ?? existing?.worldCode,
    avatar: user.avatar ?? existing?.avatar,
    progress: user.progress ?? existing?.progress,
    createdAt: user.createdAt || existing?.createdAt || Date.now(),
    updatedAt: Date.now(),
  };
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(LOCAL_AUTH_STORE, 'readwrite');
      tx.objectStore(LOCAL_AUTH_STORE).put(record);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

async function updateLocalAccountProfile(user: ServerAuthUser): Promise<void> {
  const db = await openLocalAuthDb();
  if (!db) return;
  const email = normalizeEmail(user.email);
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(LOCAL_AUTH_STORE, 'readwrite');
      const store = tx.objectStore(LOCAL_AUTH_STORE);
      const getReq = store.get(email);
      getReq.onsuccess = () => {
        const rec = getReq.result as LocalAccountRecord | undefined;
        if (!rec) return;
        store.put({
          ...rec,
          displayName: user.displayName || rec.displayName,
          worldCode: user.worldCode ?? rec.worldCode,
          avatar: user.avatar ?? rec.avatar,
          progress: user.progress ?? rec.progress,
          updatedAt: Date.now(),
        });
      };
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

async function parseJsonSafe(res: Response): Promise<{ okJson: boolean; data: Record<string, unknown> }> {
  const ct = res.headers.get('content-type') || '';
  if (!ct.toLowerCase().includes('application/json')) {
    return { okJson: false, data: {} };
  }
  try {
    return { okJson: true, data: (await res.json()) as Record<string, unknown> };
  } catch {
    return { okJson: false, data: {} };
  }
}

function buildAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'fetch',
    ...extra,
  };
  if (memoryBearerToken) {
    headers.Authorization = `Bearer ${memoryBearerToken}`;
  }
  return headers;
}

export async function serverAuthRegister(input: {
  email: string;
  password: string;
  displayName?: string;
  worldCode?: string;
}): Promise<ServerAuthUser> {
  const email = normalizeEmail(input.email);
  const password = String(input.password || '');
  let res: Response | null = null;
  try {
    res = await fetch('/api/auth/register', {
      method: 'POST',
      credentials: 'include',
      headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ ...input, email }),
    });
  } catch {
    res = null;
  }

  if (res) {
    const { okJson, data } = await parseJsonSafe(res);
    if (res.ok && okJson && data.user) {
      const token = typeof data.token === 'string' ? data.token : null;
      if (token) memoryBearerToken = token;
      const user = data.user as ServerAuthUser;
      await saveLocalAccountVerifier(user, password).catch(() => {});
      return user;
    }
    if (okJson) {
      throw makeAuthError(
        String(data.code || 'auth_error'),
        String(data.error || 'Could not create server account.'),
      );
    }
  }

  // Static local hosting fallback (when no Express backend is running, e.g. vite preview)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw makeAuthError('invalid_email', 'Please enter a valid email address.');
  }
  if (password.length < 6 || password.length > 128) {
    throw makeAuthError('weak_password', 'Password must be between 6 and 128 characters.');
  }
  const existing = await getLocalAccount(email);
  if (existing) {
    throw makeAuthError(
      'email_already_in_use',
      'This email is already registered on this local host. Switched to Sign In so you can enter your password.',
    );
  }
  const now = Date.now();
  const localUser: ServerAuthUser = {
    uid: `loc_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    email,
    displayName: (input.displayName || '').trim().slice(0, 40) || email.split('@')[0] || 'Traveler',
    provider: 'server',
    worldCode: input.worldCode,
    createdAt: now,
    updatedAt: now,
  };
  await saveLocalAccountVerifier(localUser, password);
  return localUser;
}

export async function serverAuthLogin(input: {
  email: string;
  password: string;
}): Promise<ServerAuthUser> {
  const email = normalizeEmail(input.email);
  const password = String(input.password || '');

  let res: Response | null = null;
  let parsed: { okJson: boolean; data: Record<string, unknown> } = { okJson: false, data: {} };
  try {
    res = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ email, password }),
    });
    parsed = await parseJsonSafe(res);
  } catch {
    res = null;
  }

  if (res && res.ok && parsed.okJson && parsed.data.user) {
    const token = typeof parsed.data.token === 'string' ? parsed.data.token : null;
    if (token) memoryBearerToken = token;
    const user = parsed.data.user as ServerAuthUser;
    await saveLocalAccountVerifier(user, password).catch(() => {});
    return user;
  }

  // If the server was restarted on ephemeral disk (401/empty auth-store.json) or static local host (404/network),
  // verify the password against the salted PBKDF2-SHA256 verifier saved in IndexedDB on Sign Up.
  const canRecover =
    !res || !parsed.okJson || res.status === 401;
  if (canRecover) {
    const localRec = await getLocalAccount(email);
    if (localRec) {
      const actualHex = await derivePasswordVerifier(password, localRec.saltHex).catch(() => null);
      if (actualHex && constantTimeEqualHex(actualHex, localRec.verifierHex)) {
        // Password verified! Re-sync onto server if server returned JSON 401 (meaning server store was reset).
        if (res && parsed.okJson && res.status === 401) {
          try {
            const reReg = await fetch('/api/auth/register', {
              method: 'POST',
              credentials: 'include',
              headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
              body: JSON.stringify({
                email,
                password,
                displayName: localRec.displayName,
                worldCode: localRec.worldCode,
              }),
            });
            const reRegJson = await parseJsonSafe(reReg);
            if (reReg.ok && reRegJson.okJson && reRegJson.data.user) {
              const token = typeof reRegJson.data.token === 'string' ? reRegJson.data.token : null;
              if (token) memoryBearerToken = token;
              if (localRec.avatar || localRec.progress || localRec.worldCode) {
                const synced = await serverAuthSaveProfile({
                  displayName: localRec.displayName,
                  avatar: localRec.avatar as PlayerAvatarConfig | undefined,
                  progress: localRec.progress as PlayerProgress | undefined,
                  worldCode: localRec.worldCode,
                });
                if (synced) return synced;
              }
              return reRegJson.data.user as ServerAuthUser;
            }
          } catch {
            // fall through to verified local record below
          }
        }
        return {
          uid: localRec.uid,
          email: localRec.email,
          displayName: localRec.displayName,
          provider: 'server',
          worldCode: localRec.worldCode,
          avatar: localRec.avatar,
          progress: localRec.progress,
          createdAt: localRec.createdAt,
          updatedAt: localRec.updatedAt,
        };
      }
    }
  }

  if (parsed.okJson) {
    throw makeAuthError(
      String(parsed.data.code || 'invalid_credentials'),
      String(parsed.data.error || 'Incorrect email or password.'),
    );
  }
  throw makeAuthError(
    'server_unavailable',
    'Mahigo Auth Server is unreachable and no matching local account exists yet. Please Sign Up first.',
  );
}

export async function serverAuthLogout(): Promise<void> {
  const headers = buildAuthHeaders();
  memoryBearerToken = null;
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers,
    });
  } catch {
    // ignore network errors during sign-out
  }
}

export async function serverAuthGetMe(): Promise<ServerAuthUser | null> {
  try {
    const res = await fetch('/api/auth/me', {
      credentials: 'include',
      headers: buildAuthHeaders(),
    });
    if (!res.ok) {
      if (res.status === 401) memoryBearerToken = null;
      return null;
    }
    const { okJson, data } = await parseJsonSafe(res);
    if (!okJson || !data.user) return null;
    const user = data.user as ServerAuthUser;
    await updateLocalAccountProfile(user).catch(() => {});
    return user;
  } catch {
    return null;
  }
}

export async function serverAuthSaveProfile(patch: {
  displayName?: string;
  avatar?: PlayerAvatarConfig;
  progress?: PlayerProgress;
  worldCode?: string;
}): Promise<ServerAuthUser | null> {
  try {
    const res = await fetch('/api/auth/profile', {
      method: 'PUT',
      credentials: 'include',
      headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(patch),
    });
    if (!res.ok) return null;
    const { okJson, data } = await parseJsonSafe(res);
    const user = (okJson ? (data.user as ServerAuthUser) : null) || null;
    if (user) await updateLocalAccountProfile(user).catch(() => {});
    return user;
  } catch {
    return null;
  }
}
