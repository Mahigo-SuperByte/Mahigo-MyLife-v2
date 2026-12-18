import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { ChatMessageItem, PlayerAvatarConfig, PlayerProgress } from '../game/types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

void testConnection();

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;
  // Store private PII in strictly owner-only subcollection
  const privPath = `users/${user.uid}/private/account`;
  try {
    await setDoc(
      doc(db, 'users', user.uid, 'private', 'account'),
      {
        uid: user.uid,
        email: (user.email || '').slice(0, 160),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privPath);
  }
  return user;
}

export async function signOutCloud(): Promise<void> {
  await signOut(auth);
}

export interface CloudPlayerData {
  uid: string;
  displayName: string;
  country: string;
  miiName: string;
  miiStoreData: string;
  miiSourceId?: string;
  shirtColor: string;
  pantsColor: string;
  outfitId?: string;
  accessoryId?: string;
  azureCoins: number;
  ownedBuildings: string[];
  inventory: string[];
  lastX?: number;
  lastY?: number;
  lastZ?: number;
  lastYaw?: number;
  expression?: number;
  peerId?: string;
  online: boolean;
}

export async function loadCloudPlayerProfile(uid: string): Promise<CloudPlayerData | null> {
  const path = `players/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    if (!snap.exists()) return null;
    return snap.data() as CloudPlayerData;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudPlayerProfile(
  uid: string,
  avatar: PlayerAvatarConfig,
  progress: PlayerProgress,
  pos: { x: number; y: number; z: number; yaw: number; expression: number },
  peerId?: string,
  online = true,
): Promise<void> {
  const path = `players/${uid}`;
  try {
    await setDoc(
      doc(db, 'players', uid),
      {
        uid,
        displayName: avatar.displayName.slice(0, 40) || 'Mahir',
        country: avatar.country.slice(0, 40) || 'Bangladesh',
        miiName: avatar.miiName.slice(0, 32) || 'Mahir',
        miiStoreData: avatar.miiStoreData.slice(0, 512),
        miiSourceId: avatar.miiSourceId.slice(0, 64),
        shirtColor: /^#[0-9a-fA-F]{6}$/.test(avatar.shirtColor) ? avatar.shirtColor : '#0ea5e9',
        pantsColor: /^#[0-9a-fA-F]{6}$/.test(avatar.pantsColor) ? avatar.pantsColor : '#1e293b',
        outfitId: avatar.outfitId.slice(0, 40),
        accessoryId: avatar.accessoryId.slice(0, 40),
        azureCoins: Math.max(0, Math.min(10000000, Math.round(progress.azureCoins))),
        ownedBuildings: progress.ownedBuildings.slice(0, 12),
        inventory: progress.inventory.slice(0, 40),
        lastX: pos.x,
        lastY: pos.y,
        lastZ: pos.z,
        lastYaw: pos.yaw,
        expression: Math.max(0, Math.min(27, Math.round(pos.expression))),
        peerId: (peerId || '').slice(0, 96),
        online,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeCloudPlayers(
  cb: (players: CloudPlayerData[]) => void,
): () => void {
  const path = 'players';
  const q = query(collection(db, path), limit(30));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as CloudPlayerData);
      cb(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function sendCloudChatMessage(
  uid: string,
  authorName: string,
  country: string,
  channel: 'plaza' | 'global' | 'friends',
  text: string,
): Promise<void> {
  const path = 'chat_messages';
  try {
    await addDoc(collection(db, path), {
      authorUid: uid,
      authorName: authorName.slice(0, 40),
      country: country.slice(0, 40),
      channel,
      text: text.trim().slice(0, 240),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeCloudChat(
  cb: (messages: ChatMessageItem[]) => void,
): () => void {
  const path = 'chat_messages';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(25));
  return onSnapshot(
    q,
    (snapshot) => {
      const msgs: ChatMessageItem[] = snapshot.docs
        .map((d) => {
          const data = d.data() as {
            authorUid: string;
            authorName: string;
            country: string;
            channel: 'plaza' | 'global' | 'friends';
            text: string;
            createdAt?: { toMillis?: () => number };
          };
          return {
            id: d.id,
            authorId: data.authorUid,
            authorName: data.authorName,
            country: data.country,
            channel: data.channel,
            text: data.text,
            timestamp: data.createdAt?.toMillis?.() ?? Date.now(),
            source: 'cloud' as const,
          };
        })
        .reverse();
      cb(msgs);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}
