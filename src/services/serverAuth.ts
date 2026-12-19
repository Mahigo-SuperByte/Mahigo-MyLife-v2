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

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function serverAuthRegister(input: {
  email: string;
  password: string;
  displayName?: string;
  worldCode?: string;
}): Promise<ServerAuthUser> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw makeAuthError(
      String(data.code || 'auth_error'),
      String(data.error || 'Could not create server account.'),
    );
  }
  const token = typeof data.token === 'string' ? data.token : null;
  if (token) memoryBearerToken = token;
  return data.user as ServerAuthUser;
}

export async function serverAuthLogin(input: {
  email: string;
  password: string;
}): Promise<ServerAuthUser> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw makeAuthError(
      String(data.code || 'auth_error'),
      String(data.error || 'Incorrect email or password.'),
    );
  }
  const token = typeof data.token === 'string' ? data.token : null;
  if (token) memoryBearerToken = token;
  return data.user as ServerAuthUser;
}

export async function serverAuthLogout(): Promise<void> {
  const token = memoryBearerToken;
  memoryBearerToken = null;
  if (!token) return;
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // ignore network errors during sign-out
  }
}

export async function serverAuthGetMe(): Promise<ServerAuthUser | null> {
  const token = memoryBearerToken;
  if (!token) return null;
  const res = await fetch('/api/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    if (res.status === 401) memoryBearerToken = null;
    return null;
  }
  const data = await parseJsonSafe(res);
  return (data.user as ServerAuthUser) || null;
}

export async function serverAuthSaveProfile(patch: {
  displayName?: string;
  avatar?: PlayerAvatarConfig;
  progress?: PlayerProgress;
  worldCode?: string;
}): Promise<ServerAuthUser | null> {
  const token = memoryBearerToken;
  if (!token) return null;
  const res = await fetch('/api/auth/profile', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(patch),
  });
  if (!res.ok) return null;
  const data = await parseJsonSafe(res);
  return (data.user as ServerAuthUser) || null;
}
