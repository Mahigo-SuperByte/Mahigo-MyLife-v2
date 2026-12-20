import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface ServerUserProfile {
  avatar?: {
    displayName?: string;
    country?: string;
    miiName?: string;
    miiStoreData?: string;
    miiSourceId?: string;
    shaderType?: string;
    texResolution?: number;
    shirtColor?: string;
    pantsColor?: string;
    outfitId?: string;
    accessoryId?: string;
    carriedItemId?: string;
  };
  progress?: {
    azureCoins?: number;
    ownedBuildings?: string[];
    inventory?: string[];
  };
  worldCode?: string;
}

interface StoredServerUser {
  id: string;
  email: string;
  displayName: string;
  passwordSalt: string;
  passwordHash: string;
  profile: ServerUserProfile;
  createdAt: number;
  updatedAt: number;
}

interface StoredSession {
  tokenHash: string;
  userId: string;
  expiresAt: number;
  createdAt: number;
}

interface AuthStoreData {
  users: Record<string, StoredServerUser>;
  sessions: Record<string, StoredSession>;
}

export interface PublicServerUser {
  uid: string;
  email: string;
  displayName: string;
  provider: 'server';
  worldCode?: string;
  avatar?: ServerUserProfile['avatar'];
  progress?: ServerUserProfile['progress'];
  createdAt: number;
  updatedAt: number;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function deriveScrypt(password: string, saltHex: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, saltHex, 64, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

function hashToken(token: string): string {
  const secret = process.env.SESSION_SECRET;
  if (secret) {
    return crypto.createHmac('sha256', secret).update(token).digest('hex');
  }
  return crypto.createHash('sha256').update(token).digest('hex');
}

function normalizeEmail(raw: string): string {
  return String(raw || '').trim().toLowerCase().slice(0, 160);
}

function cleanDisplayName(raw: string, fallbackEmail: string): string {
  const cleaned = String(raw || '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 40);
  if (cleaned) return cleaned;
  return fallbackEmail.split('@')[0]?.slice(0, 40) || 'Traveler';
}

function sanitizeProfile(input: unknown, existing?: ServerUserProfile): ServerUserProfile {
  const next: ServerUserProfile = {
    avatar: existing?.avatar ? { ...existing.avatar } : undefined,
    progress: existing?.progress ? { ...existing.progress } : undefined,
    worldCode: existing?.worldCode,
  };
  if (!input || typeof input !== 'object') return next;
  const obj = input as Record<string, unknown>;

  if (typeof obj.worldCode === 'string') {
    const wc = obj.worldCode.trim().slice(0, 104);
    if (/^WLD[a-zA-Z0-9_-]{3,96}$/i.test(wc)) {
      next.worldCode = wc;
    }
  }

  if (obj.avatar && typeof obj.avatar === 'object') {
    const a = obj.avatar as Record<string, unknown>;
    next.avatar = {
      displayName: typeof a.displayName === 'string' ? a.displayName.slice(0, 40) : next.avatar?.displayName,
      country: typeof a.country === 'string' ? a.country.slice(0, 40) : next.avatar?.country,
      miiName: typeof a.miiName === 'string' ? a.miiName.slice(0, 32) : next.avatar?.miiName,
      miiStoreData: typeof a.miiStoreData === 'string' ? a.miiStoreData.slice(0, 512) : next.avatar?.miiStoreData,
      miiSourceId: typeof a.miiSourceId === 'string' ? a.miiSourceId.slice(0, 64) : next.avatar?.miiSourceId,
      shaderType: typeof a.shaderType === 'string' ? a.shaderType.slice(0, 24) : next.avatar?.shaderType,
      texResolution:
        typeof a.texResolution === 'number' && Number.isFinite(a.texResolution)
          ? Math.max(128, Math.min(1024, Math.round(a.texResolution)))
          : next.avatar?.texResolution,
      shirtColor:
        typeof a.shirtColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(a.shirtColor)
          ? a.shirtColor
          : next.avatar?.shirtColor,
      pantsColor:
        typeof a.pantsColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(a.pantsColor)
          ? a.pantsColor
          : next.avatar?.pantsColor,
      outfitId: typeof a.outfitId === 'string' ? a.outfitId.slice(0, 40) : next.avatar?.outfitId,
      accessoryId: typeof a.accessoryId === 'string' ? a.accessoryId.slice(0, 40) : next.avatar?.accessoryId,
      carriedItemId: typeof a.carriedItemId === 'string' ? a.carriedItemId.slice(0, 32) : next.avatar?.carriedItemId,
    };
  }

  if (obj.progress && typeof obj.progress === 'object') {
    const p = obj.progress as Record<string, unknown>;
    next.progress = {
      azureCoins:
        typeof p.azureCoins === 'number' && Number.isFinite(p.azureCoins)
          ? Math.max(0, Math.min(10_000_000, Math.round(p.azureCoins)))
          : next.progress?.azureCoins,
      ownedBuildings: Array.isArray(p.ownedBuildings)
        ? p.ownedBuildings.filter((x): x is string => typeof x === 'string').slice(0, 16)
        : next.progress?.ownedBuildings,
      inventory: Array.isArray(p.inventory)
        ? p.inventory.filter((x): x is string => typeof x === 'string').slice(0, 60)
        : next.progress?.inventory,
    };
  }

  return next;
}

function toPublicUser(user: StoredServerUser): PublicServerUser {
  return {
    uid: user.id,
    email: user.email,
    displayName: user.displayName,
    provider: 'server',
    worldCode: user.profile.worldCode,
    avatar: user.profile.avatar,
    progress: user.profile.progress,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export class ServerAuthError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export class ServerAuthStore {
  private readonly filePath: string;
  private readonly dataDir: string;
  private data: AuthStoreData;

  constructor(dataDir: string, fileName = 'auth-store.json') {
    this.dataDir = path.resolve(dataDir);
    const resolved = path.resolve(this.dataDir, path.basename(fileName));
    if (!resolved.startsWith(this.dataDir + path.sep)) {
      throw new Error('Auth store path escaped data directory');
    }
    this.filePath = resolved;
    this.data = this.load();
    this.pruneExpiredSessions();
  }

  private load(): AuthStoreData {
    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
        return {
          users: parsed && typeof parsed.users === 'object' && parsed.users ? parsed.users : {},
          sessions:
            parsed && typeof parsed.sessions === 'object' && parsed.sessions ? parsed.sessions : {},
        };
      }
    } catch {
      // ignore corrupted file and start fresh
    }
    return { users: {}, sessions: {} };
  }

  private persist(): void {
    const serialized = JSON.stringify(this.data, null, 2);
    try {
      fs.mkdirSync(this.dataDir, { recursive: true });
      const tmpPath = `${this.filePath}.tmp`;
      fs.writeFileSync(tmpPath, serialized, 'utf8');
      try {
        fs.renameSync(tmpPath, this.filePath);
      } catch {
        fs.writeFileSync(this.filePath, serialized, 'utf8');
        try {
          if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
        } catch {
          // ignore cleanup failure
        }
      }
    } catch (err) {
      console.error('ServerAuthStore persist failed:', err);
    }
  }

  private pruneExpiredSessions(): void {
    const now = Date.now();
    let changed = false;
    for (const [key, sess] of Object.entries(this.data.sessions)) {
      if (!sess || sess.expiresAt <= now || !this.data.users[sess.userId]) {
        delete this.data.sessions[key];
        changed = true;
      }
    }
    if (changed) this.persist();
  }

  private issueSession(userId: string): string {
    this.pruneExpiredSessions();
    const token = crypto.randomBytes(32).toString('base64url');
    const tokenHash = hashToken(token);
    const now = Date.now();
    this.data.sessions[tokenHash] = {
      tokenHash,
      userId,
      createdAt: now,
      expiresAt: now + SESSION_TTL_MS,
    };
    this.persist();
    return token;
  }

  public async register(input: {
    email: string;
    password: string;
    displayName?: string;
    worldCode?: string;
  }): Promise<{ token: string; user: PublicServerUser }> {
    const email = normalizeEmail(input.email);
    const password = String(input.password || '');

    if (!EMAIL_RE.test(email)) {
      throw new ServerAuthError(400, 'invalid_email', 'Please enter a valid email address.');
    }
    if (password.length < 6 || password.length > 128) {
      throw new ServerAuthError(
        400,
        'weak_password',
        'Password must be between 6 and 128 characters.',
      );
    }

    const exists = Object.values(this.data.users).some((u) => u.email === email);
    if (exists) {
      throw new ServerAuthError(
        409,
        'email_already_in_use',
        'This email is already registered on the Mahigo Server. Switched to Sign In so you can enter your password.',
      );
    }

    const saltHex = crypto.randomBytes(16).toString('hex');
    const derived = await deriveScrypt(password, saltHex);
    const id = `srv_${crypto.randomBytes(12).toString('hex')}`;
    const now = Date.now();
    const user: StoredServerUser = {
      id,
      email,
      displayName: cleanDisplayName(input.displayName || '', email),
      passwordSalt: saltHex,
      passwordHash: derived.toString('hex'),
      profile: sanitizeProfile({ worldCode: input.worldCode }),
      createdAt: now,
      updatedAt: now,
    };
    this.data.users[id] = user;
    const token = this.issueSession(id);
    return { token, user: toPublicUser(user) };
  }

  public async login(input: {
    email: string;
    password: string;
  }): Promise<{ token: string; user: PublicServerUser }> {
    const email = normalizeEmail(input.email);
    const password = String(input.password || '');

    if (!EMAIL_RE.test(email) || password.length < 1 || password.length > 128) {
      throw new ServerAuthError(400, 'invalid_credentials', 'Enter a valid email and password.');
    }

    const user = Object.values(this.data.users).find((u) => u.email === email);
    if (!user) {
      throw new ServerAuthError(401, 'invalid_credentials', 'Incorrect email or password.');
    }

    const expected = Buffer.from(user.passwordHash, 'hex');
    const actual = await deriveScrypt(password, user.passwordSalt);
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
      throw new ServerAuthError(401, 'invalid_credentials', 'Incorrect email or password.');
    }

    user.updatedAt = Date.now();
    const token = this.issueSession(user.id);
    return { token, user: toPublicUser(user) };
  }

  public getUserByToken(token: string | null | undefined): PublicServerUser | null {
    if (!token || typeof token !== 'string' || token.length < 16 || token.length > 256) {
      return null;
    }
    const tokenHash = hashToken(token);
    const sess = this.data.sessions[tokenHash];
    if (!sess) return null;
    if (sess.expiresAt <= Date.now()) {
      delete this.data.sessions[tokenHash];
      this.persist();
      return null;
    }
    const user = this.data.users[sess.userId];
    if (!user) {
      delete this.data.sessions[tokenHash];
      this.persist();
      return null;
    }
    return toPublicUser(user);
  }

  public updateProfileByToken(
    token: string | null | undefined,
    patch: unknown,
  ): PublicServerUser | null {
    if (!token || typeof token !== 'string' || token.length < 16 || token.length > 256) {
      return null;
    }
    const tokenHash = hashToken(token);
    const sess = this.data.sessions[tokenHash];
    if (!sess || sess.expiresAt <= Date.now()) return null;
    const user = this.data.users[sess.userId];
    if (!user) return null;

    user.profile = sanitizeProfile(patch, user.profile);
    if (patch && typeof patch === 'object') {
      const displayNameRaw = (patch as Record<string, unknown>).displayName;
      if (typeof displayNameRaw === 'string' && displayNameRaw.trim()) {
        user.displayName = cleanDisplayName(displayNameRaw, user.email);
      }
    }
    user.updatedAt = Date.now();
    this.persist();
    return toPublicUser(user);
  }

  public revokeToken(token: string | null | undefined): void {
    if (!token || typeof token !== 'string') return;
    const tokenHash = hashToken(token);
    if (this.data.sessions[tokenHash]) {
      delete this.data.sessions[tokenHash];
      this.persist();
    }
  }
}
