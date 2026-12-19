export interface SavedWorldCodeRecord {
  key: string; // 'own' or friend code
  worldCode: string; // Always formatted as WLD[PeerCode]
  peerCode: string;
  label: string;
  accountUid?: string;
  updatedAt: number;
}

const WORLD_CODE_PREFIX = 'WLD';
const IDB_NAME = 'mahigo_mylife_db';
const IDB_VERSION = 1;
const IDB_STORE = 'world_codes';
const LS_FALLBACK_KEY = 'mahigo_mylife_world_codes_v1';

/**
 * Formats a raw PeerJS ID into the official Mahigo World Code format: WLD[Peer Code].
 */
export function formatWorldCode(peerCode: string): string {
  const clean = peerCode.trim().replace(/^WLD/i, '');
  return clean ? `${WORLD_CODE_PREFIX}${clean}` : '';
}

/**
 * Validates and extracts the raw PeerJS ID from a WLD[Peer Code] string.
 * Returns null if the input does not match the WLD[Peer Code] format.
 */
export function parseWorldCode(input: string): string | null {
  const trimmed = input.trim();
  if (trimmed.length < 6) return null;
  if (!/^WLD/i.test(trimmed)) return null;
  const peerCode = trimmed.slice(3).trim();
  if (!/^[a-zA-Z0-9_-]{3,96}$/.test(peerCode)) return null;
  return peerCode;
}

/**
 * Generates a stable fallback peer code if PeerJS hasn't initialized yet.
 */
export function generateFallbackPeerCode(localClientId: string): string {
  const safe = localClientId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
  return `mahigo-${safe || 'guest'}`;
}

function openWorldCodeDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readLocalFallback(): SavedWorldCodeRecord[] {
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedWorldCodeRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalFallback(list: SavedWorldCodeRecord[]): void {
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

export async function saveWorldCodeToIndexedDb(record: SavedWorldCodeRecord): Promise<boolean> {
  // Always mirror in localStorage fallback for restricted environments
  const current = readLocalFallback().filter((r) => r.key !== record.key);
  current.unshift(record);
  writeLocalFallback(current.slice(0, 30));

  const db = await openWorldCodeDb();
  if (!db) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(record);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function loadWorldCodeFromIndexedDb(
  key = 'own',
): Promise<SavedWorldCodeRecord | null> {
  const db = await openWorldCodeDb();
  if (!db) {
    return readLocalFallback().find((r) => r.key === key) ?? null;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        db.close();
        const found = (req.result as SavedWorldCodeRecord | undefined) ?? null;
        if (found) {
          resolve(found);
        } else {
          resolve(readLocalFallback().find((r) => r.key === key) ?? null);
        }
      };
      req.onerror = () => {
        db.close();
        resolve(readLocalFallback().find((r) => r.key === key) ?? null);
      };
    } catch {
      db.close();
      resolve(readLocalFallback().find((r) => r.key === key) ?? null);
    }
  });
}

export async function listSavedFriendWorldCodes(): Promise<SavedWorldCodeRecord[]> {
  const db = await openWorldCodeDb();
  if (!db) {
    return readLocalFallback().filter((r) => r.key !== 'own');
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => {
        db.close();
        const rows = (Array.isArray(req.result) ? req.result : []) as SavedWorldCodeRecord[];
        resolve(rows.filter((r) => r.key !== 'own').sort((a, b) => b.updatedAt - a.updatedAt));
      };
      req.onerror = () => {
        db.close();
        resolve(readLocalFallback().filter((r) => r.key !== 'own'));
      };
    } catch {
      db.close();
      resolve(readLocalFallback().filter((r) => r.key !== 'own'));
    }
  });
}
