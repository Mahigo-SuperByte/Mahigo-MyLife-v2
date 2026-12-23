import React, { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { MII_EXPRESSIONS } from './game/expressions';
import { MII_PRESETS } from './game/miiUtils';
import { purchaseBuildingDeed, purchaseShopItem } from './game/economy';
import type {
  AppSettings,
  BuildingDefinition,
  CameraPOV,
  CarriedItemId,
  ChatMessageItem,
  DayCycleConfig,
  DayCyclePhase,
  DroppedItemState,
  GameScreenState,
  OstTrackId,
  PlayerAvatarConfig,
  PlayerCondition,
  PlayerProgress,
  PlaygroundActivityId,
  RemotePlayerState,
  ShopItem,
  WorldZone,
} from './game/types';
import {
  CARRIED_ITEMS,
  PLAYGROUND_WARP_POINT,
  advanceEwcClockMinutes,
  getBuildingClosedNotice,
  getCountryUtcOffsetLabel,
  getNpcPhaseGreeting,
  getPhaseStartMinutes,
  getSyncedTrackForPhase,
  getUtcDayCyclePhase,
  isHomeLikeZone,
  isNpcSleepPhase,
  resolveWorldClockState,
  type InteractTarget,
  type VendingItemDef,
} from './game/worldData';
import { getLanguageOption, getUiStrings } from './game/i18n';
import { applyGameFont } from './game/fonts';
import { detectMobileTouchDevice } from './game/device';
import {
  formatWorldCode,
  generateFallbackPeerCode,
  listSavedFriendWorldCodes,
  loadWorldCodeFromIndexedDb,
  parseWorldCode,
  saveWorldCodeToIndexedDb,
  type SavedWorldCodeRecord,
} from './game/worldCode';
import { switchAudio } from './audio/switchAudio';
import {
  loadCloudPlayerProfile,
  saveCloudPlayerProfile,
  sendCloudChatMessage,
  signInWithEmail,
  signInWithGoogle,
  signOutCloud,
  signUpWithEmail,
  subscribeAuth,
  subscribeCloudChat,
  subscribeCloudPlayers,
  type CloudPlayerData,
} from './services/firebase';
import {
  serverAuthGetMe,
  serverAuthLogin,
  serverAuthLogout,
  serverAuthRegister,
  serverAuthSaveProfile,
  type ServerAuthUser,
} from './services/serverAuth';
import { pickTtsVoiceForNpc, speakMiiText } from './services/miiTts';
import { MultiplayerClient } from './services/multiplayer';
import { CustomCursor } from './components/CustomCursor';
import { TitleScreen } from './components/TitleScreen';
import { GameHUD } from './components/GameHUD';
import { MobileControls } from './components/MobileControls';
import { AvatarStudioModal } from './components/AvatarStudioModal';
import { CinemaModal } from './components/CinemaModal';
import { MyLifeTvModal, type MyLifeTvTab } from './components/MyLifeTvModal';
import { PhotoBoothModal } from './components/PhotoBoothModal';
import { ExpressionWheelModal } from './components/ExpressionWheelModal';
import { ShopDialogueModal } from './components/ShopDialogueModal';
import { SocialChatDrawer } from './components/SocialChatDrawer';
import { BuildingsDirectoryModal } from './components/BuildingsDirectoryModal';
import { TravelModal } from './components/TravelModal';
import { SettingsModal } from './components/SettingsModal';
import { AccountWorldModal } from './components/AccountWorldModal';
import { AboutModal } from './components/AboutModal';
import { WorldMapOverlay } from './components/WorldMapOverlay';
import { VendingMachineModal } from './components/VendingMachineModal';
import {
  WorldCanvas,
  type LiveMapSnapshot,
  type MobileInputState,
  type WorldCanvasHandle,
} from './components/WorldCanvas';

const STORAGE_AVATAR_KEY = 'mahigo_mylife_avatar_v1';
const STORAGE_PROGRESS_KEY = 'mahigo_mylife_progress_v1';
const STORAGE_CLIENT_ID_KEY = 'mahigo_mylife_client_id_v1';
const STORAGE_FRIENDS_KEY = 'mahigo_mylife_friends_v1';
const STORAGE_SETTINGS_KEY = 'mahigo_mylife_settings_v1';

function loadSavedSettings(): AppSettings {
  const fallback: AppSettings = {
    musicEnabled: true,
    language: 'en',
    fontFamily: 'plus-jakarta',
    timeSyncClock: true,
  };
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : true,
      language: typeof parsed.language === 'string' && parsed.language ? parsed.language : 'en',
      fontFamily: typeof parsed.fontFamily === 'string' && parsed.fontFamily ? parsed.fontFamily : 'plus-jakarta',
      timeSyncClock: typeof parsed.timeSyncClock === 'boolean' ? parsed.timeSyncClock : true,
    };
  } catch {
    return fallback;
  }
}

function getOrCreateLocalPlayerId(): string {
  try {
    const existing = localStorage.getItem(STORAGE_CLIENT_ID_KEY);
    if (existing) return existing;
    const next = `player_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(STORAGE_CLIENT_ID_KEY, next);
    return next;
  } catch {
    return `player_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function loadSavedAvatar(): PlayerAvatarConfig {
  const defaultPreset = MII_PRESETS[0]; // Pretendo ID: mahir7532
  const fallback: PlayerAvatarConfig = {
    displayName: defaultPreset.miiName,
    country: defaultPreset.country,
    miiName: defaultPreset.miiName,
    miiStoreData: defaultPreset.storeData,
    miiSourceId: defaultPreset.sourceLabel,
    shaderType: 'mylife',
    texResolution: 512,
    shirtColor: defaultPreset.shirtColor,
    pantsColor: defaultPreset.pantsColor,
    outfitId: 'default',
    accessoryId: 'none',
    carriedItemId: 'bubble_tea',
  };
  try {
    const raw = localStorage.getItem(STORAGE_AVATAR_KEY);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

function loadSavedProgress(): PlayerProgress {
  const fallback: PlayerProgress = {
    azureCoins: 260,
    ownedBuildings: ['home'],
    inventory: [],
  };
  try {
    const raw = localStorage.getItem(STORAGE_PROGRESS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      azureCoins: typeof parsed.azureCoins === 'number' ? parsed.azureCoins : 260,
      ownedBuildings: Array.isArray(parsed.ownedBuildings) ? parsed.ownedBuildings : ['home'],
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
    };
  } catch {
    return fallback;
  }
}

class AppErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 bg-slate-950 text-white flex items-center justify-center p-6">
          <div className="max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-6 space-y-3">
            <h1 className="font-display text-xl font-bold">Mahigo MyLife</h1>
            <p className="text-sm text-slate-300">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-sky-500 text-slate-950 font-semibold text-sm"
            >
              Reload World
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function MahigoWorldApp() {
  const autostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const localClientId = useMemo(() => getOrCreateLocalPlayerId(), []);

  const [screenState, setScreenState] = useState<GameScreenState>(autostart ? 'playing' : 'title');
  const [pov, setPov] = useState<CameraPOV>('1st'); // Joined as 1st person by default!
  const [zone, setZone] = useState<WorldZone>('plaza');
  const [avatar, setAvatar] = useState<PlayerAvatarConfig>(loadSavedAvatar);
  const [progress, setProgress] = useState<PlayerProgress>(loadSavedProgress);

  const [manualExpression, setManualExpression] = useState<number | null>(null);
  const [activeExpression, setActiveExpression] = useState<number>(0);
  const [headSource, setHeadSource] = useState<'ffl-wasm' | 'arian-glb' | 'procedural-fallback'>('arian-glb');

  const [ostTrack, setOstTrack] = useState<OstTrackId>(() => {
    if (!autostart) return 'title';
    const initial = getUtcDayCyclePhase(new Date(), avatar.country);
    return getSyncedTrackForPhase(initial.phase, 'plaza');
  });
  const [musicSynced, setMusicSynced] = useState(true);
  const [muted, setMuted] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [interactTarget, setInteractTarget] = useState<InteractTarget | null>(null);
  const [condition, setCondition] = useState<PlayerCondition>({
    energy: 86,
    mood: 84,
    hydration: 80,
  });
  const [actionToast, setActionToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastSpokenByNpcRef = useRef<Map<string, number>>(new Map());
  const lastGlobalSpeakRef = useRef<number>(0);

  const showToast = useCallback((msg: string) => {
    setActionToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setActionToast(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  // Settings, Language, Dropped Items & Sleep transition
  const [settings, setSettings] = useState<AppSettings>(loadSavedSettings);
  const [droppedItems, setDroppedItems] = useState<DroppedItemState[]>([]);
  const [sleepingOverlay, setSleepingOverlay] = useState(false);
  const [savedFriendCodes, setSavedFriendCodes] = useState<SavedWorldCodeRecord[]>([]);
  const [persistedOwnWorldCode, setPersistedOwnWorldCode] = useState('');

  // Modals & Drawers
  const [avatarStudioOpen, setAvatarStudioOpen] = useState(false);
  const [expressionsOpen, setExpressionsOpen] = useState(false);
  const [activeNpcId, setActiveNpcId] = useState<string | null>(null);
  const [socialOpen, setSocialOpen] = useState(false);
  const [buildingsOpen, setBuildingsOpen] = useState(false);
  const [travelOpen, setTravelOpen] = useState(false);
  const [cinemaOpen, setCinemaOpen] = useState(false);
  const [myLifeTvOpen, setMyLifeTvOpen] = useState(false);
  const [myLifeTvTab, setMyLifeTvTab] = useState<MyLifeTvTab>('live');
  const [photoBoothOpen, setPhotoBoothOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [vendingOpen, setVendingOpen] = useState(false);
  const [vendingLabel, setVendingLabel] = useState('Mahigo Vending Machine');
  const cinemaPrevMutedRef = useRef<boolean | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  // Auto-silence background OST while Star Cineplex selector/YouTube screening is open, then restore OST when done
  useEffect(() => {
    if (cinemaOpen) {
      if (cinemaPrevMutedRef.current === null) {
        cinemaPrevMutedRef.current = muted;
      }
      switchAudio.setMuted(true);
    } else if (cinemaPrevMutedRef.current !== null) {
      const restoreMuted = cinemaPrevMutedRef.current;
      cinemaPrevMutedRef.current = null;
      switchAudio.setMuted(restoreMuted);
    }
  }, [cinemaOpen, muted]);

  const t = useMemo(() => getUiStrings(settings.language), [settings.language]);

  const timeSyncClock = settings.timeSyncClock !== false;

  // World Time Clock: ON -> active country real-time (e.g. Bangladesh UTC+6), OFF -> EWC (Easiest World Clock)
  const [dayCycle, setDayCycle] = useState<DayCycleConfig>(() => {
    const initUtc = getUtcDayCyclePhase(new Date(), avatar.country);
    return resolveWorldClockState(loadSavedSettings().timeSyncClock !== false, initUtc.minutes, new Date(), avatar.country);
  });

  useEffect(() => {
    if (timeSyncClock) {
      const syncUtcNow = () => {
        setDayCycle((prev) => resolveWorldClockState(true, prev.ewcMinutes, new Date(), avatar.country));
      };
      syncUtcNow();
      const id = window.setInterval(syncUtcNow, 15000);
      return () => window.clearInterval(id);
    }

    // EWC (Easiest World Clock): advances +1 in-game minute every 1 real second
    setDayCycle((prev) => {
      const startMinutes = prev.clockMode === 'utc' ? getUtcDayCyclePhase(new Date(), avatar.country).minutes : prev.ewcMinutes;
      return resolveWorldClockState(false, startMinutes, new Date(), avatar.country);
    });
    const id = window.setInterval(() => {
      setDayCycle((prev) => {
        const nextMinutes = advanceEwcClockMinutes(prev.ewcMinutes, 1);
        return resolveWorldClockState(false, nextMinutes, new Date(), avatar.country);
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timeSyncClock, avatar.country]);

  const handleToggleTimeSyncClock = useCallback(() => {
    const nextSync = !timeSyncClock;
    setMusicSynced(true);
    setSettings((prev) => ({ ...prev, timeSyncClock: nextSync }));
    const offsetLabel = getCountryUtcOffsetLabel(avatar.country);
    showToast(
      nextSync
        ? `Time Sync Clock ON · ${avatar.country} (${offsetLabel}) synced to World Time`
        : 'Time Sync Clock OFF · EWC (Easiest World Clock) set to World Time',
    );
  }, [timeSyncClock, avatar.country, showToast]);

  const handleCycleDayPhase = useCallback(() => {
    const order: DayCyclePhase[] = ['day', 'sunset', 'night', 'midnight', 'dawn', 'sunrise'];
    setMusicSynced(true);
    if (timeSyncClock) {
      setSettings((prev) => ({ ...prev, timeSyncClock: false }));
    }
    setDayCycle((prev) => {
      const idx = order.indexOf(prev.phase);
      const nextPhase = order[(idx + 1) % order.length];
      const nextMinutes = getPhaseStartMinutes(nextPhase);
      return resolveWorldClockState(false, nextMinutes, new Date(), avatar.country);
    });
  }, [timeSyncClock, avatar.country]);

  // Strict mobile/tablet touch device detection (never shown on PC browsers, even narrow windows)
  const [isTouchViewport, setIsTouchViewport] = useState(() => detectMobileTouchDevice());
  useEffect(() => {
    const check = () => {
      setIsTouchViewport(detectMobileTouchDevice());
    };
    check();
    const coarseMq = window.matchMedia?.('(pointer: coarse)');
    coarseMq?.addEventListener?.('change', check);
    window.addEventListener('resize', check);
    return () => {
      coarseMq?.removeEventListener?.('change', check);
      window.removeEventListener('resize', check);
    };
  }, []);

  // Cloud Auth (Firebase optional) & Mahigo Server Auth (works on Render without Firebase)
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [serverUser, setServerUser] = useState<ServerAuthUser | null>(null);

  // Restore persistent Mahigo Server session cookie on reload/reopen
  useEffect(() => {
    let cancelled = false;
    serverAuthGetMe().then((user) => {
      if (cancelled || !user) return;
      setServerUser(user);
      if (user.avatar) setAvatar((prev) => ({ ...prev, ...user.avatar }));
      if (user.progress) {
        setProgress((prev) => ({
          azureCoins:
            typeof user.progress?.azureCoins === 'number'
              ? user.progress.azureCoins
              : prev.azureCoins,
          ownedBuildings: Array.isArray(user.progress?.ownedBuildings)
            ? user.progress.ownedBuildings
            : prev.ownedBuildings,
          inventory: Array.isArray(user.progress?.inventory)
            ? user.progress.inventory
            : prev.inventory,
        }));
      }
      if (user.worldCode) setPersistedOwnWorldCode(user.worldCode);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeAccountEmail = serverUser?.email || cloudUser?.email || null;
  const activeAccountName = serverUser?.displayName || cloudUser?.displayName || null;
  const activeAccountUid = serverUser?.uid || cloudUser?.uid || undefined;
  const activeAuthProvider: 'server' | 'firebase' | null = serverUser
    ? 'server'
    : cloudUser
      ? 'firebase'
      : null;
  const [cloudDirectory, setCloudDirectory] = useState<CloudPlayerData[]>([]);
  const [remotePlayers, setRemotePlayers] = useState<RemotePlayerState[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessageItem[]>([]);
  const [friends, setFriends] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_FRIENDS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [netStatus, setNetStatus] = useState({
    wsConnected: false,
    peerReady: false,
    peerId: null as string | null,
    onlineInternet: typeof navigator === 'undefined' ? true : navigator.onLine,
  });

  const worldHandleRef = useRef<WorldCanvasHandle | null>(null);
  const liveMapRef = useRef<LiveMapSnapshot | null>(null);
  const mobileInputRef = useRef<MobileInputState>({
    moveX: 0,
    moveY: 0,
    sprint: false,
    lookTurnX: 0,
    deltaYaw: 0,
    deltaPitch: 0,
  });
  const mpClientRef = useRef<MultiplayerClient | null>(null);

  const isInsideHome = isHomeLikeZone(zone);

  // Mirror state attributes onto body for testability and clean inspection
  useEffect(() => {
    document.body.dataset.state = screenState;
    document.body.dataset.zone = zone;
    document.body.dataset.pov = pov;
  }, [screenState, zone, pov]);

  // Persist avatar & progress locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AVATAR_KEY, JSON.stringify(avatar));
    } catch {
      // ignore storage errors
    }
  }, [avatar]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage errors
    }
  }, [progress]);

  const worldCode = useMemo(() => {
    if (netStatus.peerId) return formatWorldCode(netStatus.peerId);
    if (persistedOwnWorldCode) return persistedOwnWorldCode;
    return formatWorldCode(generateFallbackPeerCode(localClientId));
  }, [netStatus.peerId, persistedOwnWorldCode, localClientId]);

  // Apply settings (Music toggle + Language lang/dir + Game Font) and persist locally
  useEffect(() => {
    switchAudio.setMusicAllowed(settings.musicEnabled);
    applyGameFont(settings.fontFamily);
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage errors
    }
    const langOpt = getLanguageOption(settings.language);
    document.documentElement.lang = langOpt.code;
    document.documentElement.dir = langOpt.dir || 'ltr';
  }, [settings]);

  // Load saved World Codes from IndexedDB on startup
  useEffect(() => {
    loadWorldCodeFromIndexedDb('own')
      .then((rec) => {
        if (rec?.worldCode) setPersistedOwnWorldCode(rec.worldCode);
      })
      .catch(() => {});
    listSavedFriendWorldCodes()
      .then((rows) => setSavedFriendCodes(rows))
      .catch(() => {});
  }, []);

  // Automatically save own World Code (WLD[Peer Code]) to IndexedDB
  useEffect(() => {
    if (!worldCode) return;
    const peerCode = parseWorldCode(worldCode) || generateFallbackPeerCode(localClientId);
    saveWorldCodeToIndexedDb({
      key: 'own',
      worldCode,
      peerCode,
      label: avatar.miiName || avatar.displayName,
      accountUid: cloudUser?.uid,
      updatedAt: Date.now(),
    }).catch(() => {});
  }, [worldCode, cloudUser?.uid, avatar.miiName, avatar.displayName, localClientId]);

  // Automatically close any UI modal/drawer when entering Home or Apartment (No UI inside Home!)
  useEffect(() => {
    if (isInsideHome) {
      setAvatarStudioOpen(false);
      setExpressionsOpen(false);
      setActiveNpcId(null);
      setSocialOpen(false);
      setBuildingsOpen(false);
      setTravelOpen(false);
      setVendingOpen(false);
      setMapOpen(false);
      setSettingsOpen(false);
      setAccountOpen(false);
    }
  }, [isInsideHome]);

  // Music Sync: Dedicated Title Screen OST on 'title', Night/Midnight -> Night Market Lanterns, Day/Dawn/Sunrise/Sunset -> Mahigo Plaza Breeze, Home -> Cozy Home Lounge
  const prevMusicContextRef = useRef<{ zone: WorldZone; screen: GameScreenState }>({
    zone,
    screen: screenState,
  });
  useEffect(() => {
    const contextChanged =
      prevMusicContextRef.current.zone !== zone ||
      prevMusicContextRef.current.screen !== screenState;
    prevMusicContextRef.current = { zone, screen: screenState };

    // Always re-enable sync & switch OST immediately when changing zone (entering/exiting any building) or screen
    if (contextChanged && !musicSynced) {
      setMusicSynced(true);
    }
    if (!contextChanged && !musicSynced) return;

    if (screenState === 'title') {
      setOstTrack('title');
      switchAudio.setTrack('title', { immediate: contextChanged });
      return;
    }
    const synced = getSyncedTrackForPhase(dayCycle.phase, zone);
    setOstTrack(synced);
    switchAudio.setTrack(synced, { immediate: contextChanged });
  }, [screenState, dayCycle.phase, zone, musicSynced]);

  // Announce Good Night / Good Morning via toast & lazypy.ro TTS when NPCs walk to/from the Capsule Hotel
  const prevSleepPhaseRef = useRef<boolean | null>(null);
  useEffect(() => {
    const sleepingNow = isNpcSleepPhase(dayCycle.phase);
    if (prevSleepPhaseRef.current === null) {
      prevSleepPhaseRef.current = sleepingNow;
      return;
    }
    if (prevSleepPhaseRef.current === sleepingNow) return;
    prevSleepPhaseRef.current = sleepingNow;
    if (screenState !== 'playing') return;

    const greeting = getNpcPhaseGreeting(dayCycle.phase);
    showToast(
      sleepingNow
        ? `🔒🌙 Everyone: "${greeting.bubble}" Locking buildings against thieves & heading to NPC Apartments.`
        : `☀️ Everyone: "${greeting.bubble}" Coming out of NPC Apartments & opening buildings!`,
    );
    void speakMiiText(greeting.speech, 'en-US-AriaNeural');
  }, [dayCycle.phase, screenState, showToast]);

  // Gentle condition drift while playing so using carried drinks/snacks feels rewarding
  useEffect(() => {
    if (screenState !== 'playing') return;
    const id = window.setInterval(() => {
      setCondition((prev) => ({
        energy: Math.max(15, prev.energy - (isInsideHome ? -1 : 0.6)),
        mood: Math.max(15, prev.mood - (isInsideHome ? -0.8 : 0.35)),
        hydration: Math.max(15, prev.hydration - 0.55),
      }));
    }, 6000);
    return () => window.clearInterval(id);
  }, [screenState, isInsideHome]);

  // Start/pause Switch OST based on screenState (plays on both Title Screen & Playing!)
  useEffect(() => {
    if (screenState === 'playing' || screenState === 'title') {
      switchAudio.startMusic();
    } else {
      switchAudio.pauseMusic();
    }
  }, [screenState]);

  // Unlock browser Web Audio autoplay on first interaction while on the Title Screen
  useEffect(() => {
    if (screenState !== 'title') return;
    const unlockOnce = () => {
      switchAudio.unlock();
      if (!muted) {
        switchAudio.startMusic();
      }
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, [screenState, muted]);

  // Firebase Auth & Cloud Firestore Sync
  useEffect(() => {
    const unsubAuth = subscribeAuth(async (user) => {
      setCloudUser(user);
      if (user) {
        try {
          const profile = await loadCloudPlayerProfile(user.uid);
          if (profile) {
            setAvatar((prev) => ({
              ...prev,
              displayName: profile.displayName || prev.displayName,
              country: profile.country || prev.country,
              miiName: profile.miiName || prev.miiName,
              miiStoreData: profile.miiStoreData || prev.miiStoreData,
              miiSourceId: profile.miiSourceId || prev.miiSourceId,
              shirtColor: profile.shirtColor || prev.shirtColor,
              pantsColor: profile.pantsColor || prev.pantsColor,
              outfitId: profile.outfitId || prev.outfitId,
              accessoryId: (profile.accessoryId as PlayerAvatarConfig['accessoryId']) || prev.accessoryId,
            }));
            setProgress({
              azureCoins: typeof profile.azureCoins === 'number' ? profile.azureCoins : 260,
              ownedBuildings: Array.isArray(profile.ownedBuildings) ? profile.ownedBuildings : ['home'],
              inventory: Array.isArray(profile.inventory) ? profile.inventory : [],
            });
          }
        } catch {
          // ignore if offline
        }
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!cloudUser) return;
    const unsubPlayers = subscribeCloudPlayers((list) => {
      setCloudDirectory(list);
    });
    const unsubChat = subscribeCloudChat((cloudMsgs) => {
      setChatMessages((prev) => {
        const merged = [...prev];
        for (const cm of cloudMsgs) {
          if (!merged.some((m) => m.id === cm.id)) merged.push(cm);
        }
        return merged.sort((a, b) => a.timestamp - b.timestamp).slice(-80);
      });
    });
    return () => {
      unsubPlayers();
      unsubChat();
    };
  }, [cloudUser]);

  // Debounced cloud save (Server Multiplayer Cloud + Firestore when signed in)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const pos = worldHandleRef.current?.getPlayerPosition() || { x: 0, y: 0, z: 14, yaw: Math.PI };
      const pid = cloudUser?.uid || localClientId;

      fetch('/api/multiplayer/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: pid,
          displayName: avatar.displayName,
          country: avatar.country,
          miiName: avatar.miiName,
          miiStoreData: avatar.miiStoreData,
          shirtColor: avatar.shirtColor,
          pantsColor: avatar.pantsColor,
          outfitId: avatar.outfitId,
          accessoryId: avatar.accessoryId,
          x: pos.x,
          y: pos.y,
          z: pos.z,
          yaw: pos.yaw,
          expression: activeExpression,
          zone,
          peerId: mpClientRef.current?.getPeerId() || undefined,
          worldCode,
          azureCoins: progress.azureCoins,
          ownedBuildings: progress.ownedBuildings,
          inventory: progress.inventory,
          online: true,
        }),
      }).catch(() => {});

      if (cloudUser) {
        saveCloudPlayerProfile(
          cloudUser.uid,
          avatar,
          progress,
          { ...pos, expression: activeExpression },
          mpClientRef.current?.getPeerId() || undefined,
          true,
          worldCode,
        ).catch(() => {});
      }

      if (serverUser) {
        serverAuthSaveProfile({
          displayName: avatar.displayName,
          avatar,
          progress,
          worldCode,
        }).catch(() => {});
      }
    }, 1400);

    return () => window.clearTimeout(timer);
  }, [avatar, progress, zone, activeExpression, cloudUser, serverUser, localClientId, worldCode]);

  // Real-time WebSocket + PeerJS Multiplayer Client
  useEffect(() => {
    const client = new MultiplayerClient(cloudUser?.uid || localClientId, {
      onStatusChange: setNetStatus,
      onPlayersChange: setRemotePlayers,
      onChatMessage: (msg) => {
        setChatMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg].slice(-80);
        });
      },
    });
    mpClientRef.current = client;

    client.connect({
      id: cloudUser?.uid || localClientId,
      displayName: avatar.displayName,
      country: avatar.country,
      miiName: avatar.miiName,
      miiStoreData: avatar.miiStoreData,
      shirtColor: avatar.shirtColor,
      pantsColor: avatar.pantsColor,
      outfitId: avatar.outfitId,
      accessoryId: avatar.accessoryId,
      x: 0,
      y: 0,
      z: 14,
      yaw: Math.PI,
      expression: 0,
      zone: 'plaza',
      isMoving: false,
      isSprinting: false,
      isJumping: false,
      updatedAt: Date.now(),
    });

    // Fetch initial server cloud directory
    fetch('/api/multiplayer/directory')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.players && Array.isArray(data.players)) {
          setCloudDirectory(
            data.players.map((p: RemotePlayerState) => ({
              uid: p.id,
              displayName: p.displayName,
              country: p.country,
              miiName: p.miiName,
              miiStoreData: p.miiStoreData,
              shirtColor: p.shirtColor,
              pantsColor: p.pantsColor,
              azureCoins: 0,
              ownedBuildings: [],
              inventory: [],
              online: Boolean((p as unknown as { online?: boolean }).online),
            })),
          );
        }
      })
      .catch(() => {});

    return () => {
      client.disconnect();
      mpClientRef.current = null;
    };
  }, [cloudUser?.uid, localClientId]);

  const handleTogglePov = useCallback(() => {
    setPov((prev) => (prev === '1st' ? '2nd' : prev === '2nd' ? '3rd' : '1st'));
  }, []);

  const handleStartWorld = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    switchAudio.unlock();
    setScreenState('playing');
    // Auto-lock cursor on PC desktop only (never on mobile touch devices)
    if (!isTouchViewport) {
      worldHandleRef.current?.requestPointerLock();
    }
  }, [isTouchViewport]);

  // Global hotkeys (Title Enter/Space start, Pause Esc/P, Expression hotkeys 1-9/0)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (screenState === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        if (!avatarStudioOpen && !settingsOpen && !accountOpen) {
          e.preventDefault();
          handleStartWorld();
        }
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (
          avatarStudioOpen ||
          expressionsOpen ||
          activeNpcId ||
          socialOpen ||
          buildingsOpen ||
          travelOpen ||
          vendingOpen ||
          cinemaOpen ||
          myLifeTvOpen ||
          photoBoothOpen ||
          settingsOpen ||
          accountOpen
        ) {
          setAvatarStudioOpen(false);
          setExpressionsOpen(false);
          setActiveNpcId(null);
          setSocialOpen(false);
          setBuildingsOpen(false);
          setTravelOpen(false);
          setVendingOpen(false);
          setCinemaOpen(false);
          setMyLifeTvOpen(false);
          setPhotoBoothOpen(false);
          setSettingsOpen(false);
          setAccountOpen(false);
          return;
        }
        if (e.code === 'KeyP' && screenState !== 'title') {
          setScreenState((prev) => (prev === 'playing' ? 'paused' : 'playing'));
        }
        return;
      }

      if (screenState === 'playing') {
        if (e.code === 'KeyM' && !e.repeat && !isInsideHome) {
          e.preventDefault();
          switchAudio.playUiClick();
          setMapOpen((prev) => !prev);
          return;
        }
        const matched = MII_EXPRESSIONS.find((exp) => exp.hotkey === e.key);
        if (matched) {
          setManualExpression((prev) => {
            const next = prev === matched.index ? null : matched.index;
            if (next !== null) switchAudio.playExpressionSound(next);
            return next;
          });
        } else if (e.code === 'Backquote') {
          setManualExpression(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screenState,
    isInsideHome,
    avatarStudioOpen,
    expressionsOpen,
    activeNpcId,
    socialOpen,
    buildingsOpen,
    travelOpen,
    vendingOpen,
    cinemaOpen,
    myLifeTvOpen,
    photoBoothOpen,
    settingsOpen,
    accountOpen,
    handleStartWorld,
  ]);

  const handleBuyItem = useCallback((item: ShopItem) => {
    let outcome: { ok: boolean; reason?: string } = { ok: false };
    setProgress((prev) => {
      // Allow re-equipping already owned Artisan outfits free
      if (item.category === 'outfit' && prev.inventory.includes(item.id)) {
        outcome = { ok: true };
        return prev;
      }
      const res = purchaseShopItem(prev, item);
      outcome = { ok: res.ok, reason: res.reason };
      return res.nextProgress;
    });

    if (item.category === 'outfit') {
      setAvatar((prev) => ({
        ...prev,
        shirtColor: item.shirtColor || prev.shirtColor,
        pantsColor: item.pantsColor || prev.pantsColor,
        accessoryId: item.accessoryId || prev.accessoryId,
        outfitId: item.id,
      }));
    }
    const matchedProp = CARRIED_ITEMS.find((ci) => ci.shopItemId === item.id || ci.id === item.carriedItemId);
    if (matchedProp) {
      setAvatar((prev) => ({ ...prev, carriedItemId: matchedProp.id }));
    }
    if (outcome.ok) {
      worldHandleRef.current?.triggerAction('purchase', 2.0);
      showToast(`Purchased ${item.name}!`);
    }
    return outcome;
  }, [showToast]);

  const handlePurchaseVendingItem = useCallback(
    (item: VendingItemDef) => {
      if (progress.azureCoins < item.price) {
        switchAudio.playUiBack();
        showToast(`Need ${item.price} MhAC for ${item.name}`);
        return;
      }
      const matchedDef = CARRIED_ITEMS.find((ci) => ci.id === item.carriedItemId);
      setProgress((prev) => {
        if (prev.azureCoins < item.price) return prev;
        const nextInv =
          matchedDef?.shopItemId && !prev.inventory.includes(matchedDef.shopItemId)
            ? [...prev.inventory, matchedDef.shopItemId]
            : prev.inventory;
        return {
          ...prev,
          azureCoins: prev.azureCoins - item.price,
          inventory: nextInv,
        };
      });
      setAvatar((prev) => ({ ...prev, carriedItemId: item.carriedItemId }));
      switchAudio.playPurchaseFanfare();
      worldHandleRef.current?.triggerAction('purchase', 1.8);
      setVendingOpen(false);
      showToast(`Bought ${item.icon} ${item.name}! Press [Q] to use it!`);
    },
    [progress.azureCoins, showToast],
  );

  const unlockedCarriedItems = useMemo(
    () =>
      CARRIED_ITEMS.filter(
        (item) => item.starter || (item.shopItemId ? progress.inventory.includes(item.shopItemId) : false),
      ),
    [progress.inventory],
  );

  const activeCarriedItem = useMemo(() => {
    const id = avatar.carriedItemId ?? 'bubble_tea';
    if (id === 'none') return CARRIED_ITEMS.find((i) => i.id === 'none') || CARRIED_ITEMS[0];
    return unlockedCarriedItems.find((i) => i.id === id) || CARRIED_ITEMS[0];
  }, [avatar.carriedItemId, unlockedCarriedItems]);

  // Automatic Speaking (lazypy.ro TTS, NO Web Speech API) when walking up to any Mii NPC
  useEffect(() => {
    if (screenState !== 'playing' || isInsideHome || activeNpcId) return;
    if (!interactTarget || interactTarget.type !== 'talk_npc') return;
    const npc = interactTarget.npc;
    const now = Date.now();
    const lastNpc = lastSpokenByNpcRef.current.get(npc.id) || 0;
    if (now - lastNpc < 22_000 || now - lastGlobalSpeakRef.current < 5_000) return;
    lastSpokenByNpcRef.current.set(npc.id, now);
    lastGlobalSpeakRef.current = now;
    const voice = pickTtsVoiceForNpc(npc);
    showToast(`🗣️ ${npc.name}: "${npc.greeting}"`);
    void speakMiiText(npc.greeting, voice);
  }, [screenState, isInsideHome, activeNpcId, interactTarget, showToast]);

  const handleCycleCarriedItem = useCallback(() => {
    // Include Empty Hands ('none') right inside the [R] item selector rotation
    const pool = unlockedCarriedItems;
    const currentIdx = pool.findIndex((i) => i.id === activeCarriedItem.id);
    const nextItem = pool[(currentIdx + 1) % pool.length];
    if (!nextItem) return;
    setAvatar((prev) => ({ ...prev, carriedItemId: nextItem.id }));
    showToast(
      nextItem.id === 'none'
        ? '✋ Empty Hands selected (press R to equip an item)'
        : `Carrying ${nextItem.icon} ${nextItem.name}`,
    );
  }, [unlockedCarriedItems, activeCarriedItem.id, showToast]);

  const handleUseCarriedItem = useCallback(() => {
    const item = activeCarriedItem;
    if (item.id === 'none') {
      worldHandleRef.current?.triggerAction('talk', 1.2);
      showToast('✋ Waved with Empty Hands — press R to equip an item');
      return;
    }
    const actionMap: Record<CarriedItemId, Parameters<NonNullable<WorldCanvasHandle>['triggerAction']>[0]> = {
      bubble_tea: 'sip',
      mango_lassi: 'sip',
      biryani_box: 'eat',
      matcha_mochi: 'eat',
      kfc_bucket: 'eat',
      fruit_basket: 'eat',
      gold_bar: 'talk',
      notebook_pen: 'talk',
      iced_matcha: 'sip',
      fuchka_plate: 'eat',
      popcorn_cup: 'eat',
      chicken_pop: 'eat',
      fanta_soda: 'sip',
      croissant_plate: 'eat',
      first_aid: 'talk',
      attar_bottle: 'talk',
      camera: 'camera',
      guitar: 'guitar',
      football: 'football',
      lantern: 'lantern',
      umbrella: 'umbrella',
      none: 'talk',
    };
    worldHandleRef.current?.triggerUseItem(item.id, item.sfxKind, actionMap[item.id] ?? 'talk');
    setCondition((prev) => ({
      energy: Math.max(0, Math.min(100, prev.energy + (item.energyDelta ?? 0))),
      mood: Math.max(0, Math.min(100, prev.mood + (item.moodDelta ?? 0))),
      hydration: Math.max(0, Math.min(100, prev.hydration + (item.hydrationDelta ?? 0))),
    }));
    showToast(`${item.icon} ${item.actionLabel}: ${item.name}`);
  }, [activeCarriedItem, showToast]);

  const handleDropCarriedItem = useCallback(() => {
    if (!avatar.carriedItemId || avatar.carriedItemId === 'none') {
      showToast('No item in hand to drop');
      return;
    }
    const itemDef = CARRIED_ITEMS.find((i) => i.id === avatar.carriedItemId);
    const dropPos = worldHandleRef.current?.getDropPosition();
    if (!dropPos) return;
    const dropped: DroppedItemState = {
      id: `drop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      itemId: avatar.carriedItemId,
      zone: dropPos.zone,
      x: dropPos.x,
      y: dropPos.y,
      z: dropPos.z,
    };
    setDroppedItems((prev) => [...prev.slice(-19), dropped]);
    setAvatar((prev) => ({ ...prev, carriedItemId: 'none' }));
    worldHandleRef.current?.triggerAction('drop', 0.9);
    showToast(`Dropped ${itemDef ? `${itemDef.icon} ${itemDef.name}` : 'item'} (press E or X to pick up)`);
  }, [avatar.carriedItemId, showToast]);

  const handlePickupItem = useCallback(
    (dropped: DroppedItemState) => {
      const itemDef = CARRIED_ITEMS.find((i) => i.id === dropped.itemId);
      setDroppedItems((prev) => prev.filter((d) => d.id !== dropped.id));
      setAvatar((prev) => ({ ...prev, carriedItemId: dropped.itemId }));
      worldHandleRef.current?.triggerAction('pickup', 1.0);
      showToast(`Picked up ${itemDef ? `${itemDef.icon} ${itemDef.name}` : 'item'}`);
    },
    [showToast],
  );

  const handlePlayPlayground = useCallback(
    (activity: PlaygroundActivityId) => {
      const messages: Record<PlaygroundActivityId, string> = {
        swing: 'Swinging high in the Kids Playground! (+10 Mood)',
        slide: 'Wheee! Sliding down the golden chute! (+8 Mood)',
        seesaw: 'Bouncing on the Playground Seesaw! (+8 Mood)',
        merry_go_round: 'Spinning on the Merry-Go-Round! (+10 Mood)',
        sandbox: 'Built a golden Mahigo sandcastle! (+12 Mood, +5 MhAC)',
      };
      setCondition((prev) => ({
        ...prev,
        mood: Math.min(100, prev.mood + (activity === 'sandbox' ? 12 : 10)),
        energy: Math.max(15, prev.energy - 1),
      }));
      if (activity === 'sandbox') {
        setProgress((prev) => ({ ...prev, azureCoins: prev.azureCoins + 5 }));
      }
      showToast(messages[activity]);
    },
    [showToast],
  );

  const handleSleepInBed = useCallback(() => {
    setSleepingOverlay(true);
    worldHandleRef.current?.triggerAction('sleep', 2.2);
    switchAudio.playSleepSnore();
    window.setTimeout(() => {
      setSettings((prev) => ({ ...prev, timeSyncClock: false }));
      setDayCycle(resolveWorldClockState(false, getPhaseStartMinutes('sunrise'), new Date()));
      setCondition((prev) => ({
        energy: 100,
        mood: 100,
        hydration: Math.max(prev.hydration, 85),
      }));
      showToast('Slept well until Sunrise! Energy & Mood restored.');
    }, 650);
    window.setTimeout(() => {
      setSleepingOverlay(false);
    }, 1500);
  }, [showToast]);

  const handleBuyBuilding = useCallback((building: BuildingDefinition) => {
    let outcome: { ok: boolean; reason?: string } = { ok: false };
    setProgress((prev) => {
      const res = purchaseBuildingDeed(prev, building);
      outcome = { ok: res.ok, reason: res.reason };
      return res.nextProgress;
    });
    return outcome;
  }, []);

  const handleSendMessage = useCallback(
    (channel: 'plaza' | 'global' | 'friends', text: string) => {
      const msg: ChatMessageItem = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        authorId: cloudUser?.uid || localClientId,
        authorName: avatar.miiName || avatar.displayName,
        country: avatar.country,
        channel,
        text,
        timestamp: Date.now(),
        source: 'ws',
      };
      setChatMessages((prev) => [...prev, msg].slice(-80));
      mpClientRef.current?.sendChat(msg);
      worldHandleRef.current?.triggerAction('chat', 1.8);
      if (cloudUser) {
        sendCloudChatMessage(
          cloudUser.uid,
          avatar.miiName || avatar.displayName,
          avatar.country,
          channel,
          text,
        ).catch(() => {});
      }
    },
    [cloudUser, localClientId, avatar],
  );

  const handleAddFriend = useCallback((playerName: string) => {
    setFriends((prev) => {
      const next = prev.includes(playerName) ? prev : [...prev, playerName];
      try {
        localStorage.setItem(STORAGE_FRIENDS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleSaveWorldCode = useCallback(() => {
    const peerCode = parseWorldCode(worldCode) || generateFallbackPeerCode(localClientId);
    saveWorldCodeToIndexedDb({
      key: 'own',
      worldCode,
      peerCode,
      label: avatar.miiName || avatar.displayName,
      accountUid: activeAccountUid,
      updatedAt: Date.now(),
    })
      .then(() => {
        if (serverUser) {
          serverAuthSaveProfile({
            displayName: avatar.displayName,
            avatar,
            progress,
            worldCode,
          }).catch(() => {});
          showToast(`World Code ${worldCode} saved to IndexedDB & Mahigo Server Account`);
        } else if (cloudUser) {
          const pos = worldHandleRef.current?.getPlayerPosition() || { x: 0, y: 0, z: 14, yaw: Math.PI };
          saveCloudPlayerProfile(
            cloudUser.uid,
            avatar,
            progress,
            { ...pos, expression: activeExpression },
            peerCode,
            true,
            worldCode,
          ).catch(() => {});
          showToast(`World Code ${worldCode} saved to IndexedDB & Mahigo Account`);
        } else {
          showToast(`World Code ${worldCode} saved to IndexedDB`);
        }
      })
      .catch(() => {
        showToast(`Could not save World Code`);
      });
  }, [
    worldCode,
    localClientId,
    avatar,
    serverUser,
    cloudUser,
    activeAccountUid,
    progress,
    activeExpression,
    showToast,
  ]);

  const handleJoinWorldCode = useCallback(
    (rawCode: string): { ok: boolean; message: string } => {
      const peerCode = parseWorldCode(rawCode);
      if (!peerCode) {
        return {
          ok: false,
          message: 'Use format WLD[Peer Code], e.g. WLDmahigo-abc123.',
        };
      }
      const normalized = formatWorldCode(peerCode);
      const record: SavedWorldCodeRecord = {
        key: normalized,
        worldCode: normalized,
        peerCode,
        label: `Friend (${normalized.slice(0, 14)})`,
        accountUid: cloudUser?.uid,
        updatedAt: Date.now(),
      };
      saveWorldCodeToIndexedDb(record)
        .then(() => listSavedFriendWorldCodes())
        .then((rows) => setSavedFriendCodes(rows))
        .catch(() => {});

      handleAddFriend(normalized);
      const res = mpClientRef.current?.connectToFriendPeer(peerCode) ?? {
        ok: true,
        message: `Queued connection to ${normalized}.`,
      };
      showToast(res.message);
      return res;
    },
    [cloudUser?.uid, handleAddFriend, showToast],
  );

  return (
    <div className="relative w-full h-full overflow-hidden">
      <CustomCursor enabled={!isInsideHome && !isTouchViewport} pointerLocked={pointerLocked} />

      <WorldCanvas
        screenState={screenState}
        pov={pov}
        zone={zone}
        avatar={avatar}
        manualExpression={manualExpression}
        remotePlayers={remotePlayers}
        droppedItems={droppedItems}
        dayCycle={dayCycle}
        mobileInputRef={mobileInputRef}
        worldHandleRef={worldHandleRef}
        onCoinCollected={(amount) =>
          setProgress((prev) => ({ ...prev, azureCoins: prev.azureCoins + amount }))
        }
        onInteractTargetChange={setInteractTarget}
        onZoneChange={setZone}
        onTalkNpc={(npcId) => {
          const now = Date.now();
          lastSpokenByNpcRef.current.set(npcId, now);
          lastGlobalSpeakRef.current = now;
          setActiveNpcId(npcId);
        }}
        onOpenTravel={() => setTravelOpen(true)}
        onOpenCinema={() => setCinemaOpen(true)}
        onOpenMyLifeTv={() => {
          setMyLifeTvTab('live');
          setMyLifeTvOpen(true);
        }}
        onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
        onOpenVending={(label) => {
          setVendingLabel(label);
          setVendingOpen(true);
        }}
        liveMapRef={liveMapRef}
        onActiveExpressionChange={setActiveExpression}
        onPointerLockChange={setPointerLocked}
        onMiiSourceResolved={setHeadSource}
        onTogglePov={handleTogglePov}
        onUseCarriedItem={handleUseCarriedItem}
        onCycleCarriedItem={handleCycleCarriedItem}
        onDropCarriedItem={handleDropCarriedItem}
        onPickupItem={handlePickupItem}
        onSleepInBed={handleSleepInBed}
        onBuildingLocked={(b) => showToast(`🔒 ${getBuildingClosedNotice(b)}`)}
        onPlayPlayground={handlePlayPlayground}
        onStateBroadcast={(netState) => {
          mpClientRef.current?.sendState({
            ...netState,
            avatar,
          });
        }}
      />

      {/* Brief dreamy transition when sleeping in bed at night */}
      {sleepingOverlay && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center pointer-events-none transition-opacity duration-500">
          <div className="text-center text-sky-100 space-y-2">
            <p className="font-display text-2xl font-bold tracking-wide">Zzz... Sleeping until Sunrise</p>
            <p className="text-xs text-sky-300/80">Restoring Energy &amp; Mood in Mahigo MyLife</p>
          </div>
        </div>
      )}

      {screenState === 'title' && (
        <TitleScreen
          country={avatar.country}
          miiName={avatar.miiName}
          miiSourceId={avatar.miiSourceId}
          language={settings.language}
          cloudUserEmail={activeAccountEmail}
          worldCode={worldCode}
          ostTrack={ostTrack}
          muted={muted}
          onSelectTrack={(track) => {
            setMusicSynced(false);
            setOstTrack(track);
            switchAudio.setTrack(track);
          }}
          onToggleMute={() => {
            const next = !muted;
            setMuted(next);
            switchAudio.setMuted(next);
          }}
          onCountryChange={(country) => setAvatar((prev) => ({ ...prev, country }))}
          onOpenAvatarStudio={() => setAvatarStudioOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenAccount={() => setAccountOpen(true)}
          onOpenNews={() => {
            setMyLifeTvTab('changelog');
            setMyLifeTvOpen(true);
          }}
          onOpenAbout={() => setAboutOpen(true)}
          onStart={handleStartWorld}
        />
      )}

      {screenState === 'playing' && (
        <>
          <GameHUD
            zone={zone}
            pov={pov}
            avatar={avatar}
            progress={progress}
            activeExpression={activeExpression}
            ostTrack={ostTrack}
            musicSynced={musicSynced}
            muted={muted}
            pointerLocked={pointerLocked}
            onlineCount={remotePlayers.length + 1}
            interactTarget={interactTarget}
            dayCycle={dayCycle}
            timeSyncClock={timeSyncClock}
            condition={condition}
            carriedItem={activeCarriedItem}
            actionToast={actionToast}
            language={settings.language}
            onTogglePov={handleTogglePov}
            onSelectTrack={(track) => {
              setMusicSynced(false);
              setOstTrack(track);
              switchAudio.setTrack(track);
            }}
            onToggleMute={() => {
              const next = !muted;
              setMuted(next);
              switchAudio.setMuted(next);
            }}
            onLockCursor={() => worldHandleRef.current?.requestPointerLock()}
            onOpenAvatarStudio={() => setAvatarStudioOpen(true)}
            onOpenExpressions={() => setExpressionsOpen(true)}
            onOpenSocial={() => setSocialOpen(true)}
            onOpenBuildingsMap={() => setBuildingsOpen(true)}
            onOpenTravel={() => setTravelOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onCycleDayPhase={handleCycleDayPhase}
            onToggleTimeSyncClock={handleToggleTimeSyncClock}
            onTriggerEmote={(em) => worldHandleRef.current?.triggerEmote(em)}
            onTriggerInteract={() => worldHandleRef.current?.triggerInteract()}
            onUseCarriedItem={handleUseCarriedItem}
            onCycleCarriedItem={handleCycleCarriedItem}
            onDropCarriedItem={handleDropCarriedItem}
            onOpenCinema={() => setCinemaOpen(true)}
            onOpenMyLifeTv={() => {
              setMyLifeTvTab('live');
              setMyLifeTvOpen(true);
            }}
            mapOpen={mapOpen}
            onToggleMap={() => setMapOpen((prev) => !prev)}
            onPause={() => setScreenState('paused')}
          />

          <WorldMapOverlay
            open={mapOpen && !isInsideHome}
            liveMapRef={liveMapRef}
            onWarpToPoint={(x, z) => {
              worldHandleRef.current?.warpToPlazaPoint(x, z);
              showToast('Jumped to selected plaza location!');
            }}
            onClose={() => setMapOpen(false)}
          />

          <MobileControls
            visible={
              isTouchViewport &&
              !avatarStudioOpen &&
              !expressionsOpen &&
              !activeNpcId &&
              !socialOpen &&
              !buildingsOpen &&
              !travelOpen &&
              !cinemaOpen &&
              !myLifeTvOpen &&
              !photoBoothOpen &&
              !vendingOpen &&
              !settingsOpen &&
              !accountOpen
            }
            mobileInputRef={mobileInputRef}
            canInteract={Boolean(interactTarget)}
            interactLabel={interactTarget?.label}
            onJump={() => worldHandleRef.current?.triggerJump()}
            onInteract={() => worldHandleRef.current?.triggerInteract()}
            onTogglePov={handleTogglePov}
          />
        </>
      )}

      {screenState === 'paused' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4">
          <div
            role="dialog"
            aria-label="Game Paused"
            className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 text-center space-y-4"
          >
            <h2 className="font-display text-2xl font-bold text-slate-900">{t.pausedTitle}</h2>
            <p className="text-xs text-slate-500">
              {avatar.miiName} · {avatar.country} · {progress.azureCoins} MhAC
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  switchAudio.playUiClick();
                  setScreenState('playing');
                  if (!isTouchViewport) {
                    worldHandleRef.current?.requestPointerLock();
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-semibold text-sm"
              >
                {t.resume}
              </button>
              <button
                type="button"
                onClick={() => {
                  switchAudio.playUiClick();
                  setScreenState('playing');
                  setAvatarStudioOpen(true);
                }}
                className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-sm"
              >
                {t.miiStudio}
              </button>
              <button
                type="button"
                onClick={() => {
                  switchAudio.playUiClick();
                  setSettingsOpen(true);
                }}
                className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-sm"
              >
                {t.settings}
              </button>
              <button
                type="button"
                onClick={() => {
                  switchAudio.playUiClick();
                  setAccountOpen(true);
                }}
                className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-sm"
              >
                {t.account} · {worldCode}
              </button>
              <button
                type="button"
                onClick={() => {
                  switchAudio.playUiBack();
                  setZone('plaza');
                  setScreenState('title');
                }}
                className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm"
              >
                {t.returnTitle}
              </button>
            </div>
            <div className="text-[11px] text-slate-500 pt-1 space-y-0.5">
              <p className="font-semibold text-slate-700">
                This Game is Created by Nintendo of Bangladesh (SonarBangla).
              </p>
              <p>This Game is not Affiliated or Endorsed with Nintendo.</p>
            </div>
          </div>
        </div>
      )}

      {/* Modals (never shown when inside a Home/Apartment) */}
      <AvatarStudioModal
        open={avatarStudioOpen && !isInsideHome}
        avatar={avatar}
        headSource={headSource}
        onApplyAvatar={(next) => setAvatar(next)}
        onLoadFflResource={(buf) =>
          worldHandleRef.current
            ? worldHandleRef.current.loadLocalFflResource(buf)
            : Promise.resolve(false)
        }
        onClose={() => setAvatarStudioOpen(false)}
      />

      <ExpressionWheelModal
        open={expressionsOpen && !isInsideHome}
        activeExpression={activeExpression}
        manualExpression={manualExpression}
        onSelectExpression={(idx) => {
          setManualExpression(idx);
          if (idx !== null) {
            switchAudio.playExpressionSound(idx);
          }
        }}
        onClose={() => setExpressionsOpen(false)}
      />

      <ShopDialogueModal
        npcId={!isInsideHome ? activeNpcId : null}
        dayPhase={dayCycle.phase}
        progress={progress}
        onBuyItem={handleBuyItem}
        onBuyBuilding={handleBuyBuilding}
        onEnterBuilding={(b) => worldHandleRef.current?.enterZone(b.zone)}
        onClose={() => setActiveNpcId(null)}
      />

      <BuildingsDirectoryModal
        open={buildingsOpen && !isInsideHome}
        dayPhase={dayCycle.phase}
        progress={progress}
        onBuyBuilding={handleBuyBuilding}
        onEnterBuilding={(b) => worldHandleRef.current?.enterZone(b.zone)}
        onGoToPlayground={() => {
          worldHandleRef.current?.warpToPlazaPoint(
            PLAYGROUND_WARP_POINT.x,
            PLAYGROUND_WARP_POINT.z,
            PLAYGROUND_WARP_POINT.yaw,
          );
          showToast('Arrived at Kids Playground! Press [E] on Swings, Slide, Seesaw, Merry-Go-Round, or Sandbox.');
        }}
        onClose={() => setBuildingsOpen(false)}
      />

      <TravelModal
        open={travelOpen && !isInsideHome}
        activeCountry={avatar.country}
        onSelectCountry={(country) => {
          setAvatar((prev) => ({ ...prev, country }));
          worldHandleRef.current?.triggerAction('travel', 2.0);
          showToast(`Welcome to ${country}! World transformed.`);
        }}
        onClose={() => setTravelOpen(false)}
      />

      <CinemaModal
        open={cinemaOpen && !isInsideHome}
        progress={progress}
        activeCarriedItem={activeCarriedItem}
        onBuyItem={handleBuyItem}
        onUseCarriedItem={handleUseCarriedItem}
        onSitInSeat={() => worldHandleRef.current?.sitInCinemaSeat()}
        onStandUp={() => worldHandleRef.current?.standUpFromCinemaSeat()}
        onClose={() => setCinemaOpen(false)}
      />

      <MyLifeTvModal
        open={myLifeTvOpen}
        initialTab={myLifeTvTab}
        dayCycle={dayCycle}
        onClose={() => setMyLifeTvOpen(false)}
      />

      <PhotoBoothModal
        open={photoBoothOpen}
        avatar={avatar}
        initialExpression={activeExpression}
        onClose={() => setPhotoBoothOpen(false)}
      />

      <VendingMachineModal
        open={vendingOpen && !isInsideHome}
        machineLabel={vendingLabel}
        azureCoins={progress.azureCoins}
        onBuyItem={handlePurchaseVendingItem}
        onClose={() => setVendingOpen(false)}
      />

      <SocialChatDrawer
        open={socialOpen && !isInsideHome}
        localDisplayName={avatar.miiName || avatar.displayName}
        localCountry={avatar.country}
        netStatus={netStatus}
        cloudUserEmail={activeAccountEmail}
        worldCode={worldCode}
        remotePlayers={remotePlayers}
        cloudDirectory={cloudDirectory}
        messages={chatMessages}
        friends={friends}
        onAddFriend={handleAddFriend}
        onJoinWorldCode={handleJoinWorldCode}
        onSendMessage={handleSendMessage}
        onCloudSignIn={() => {
          setAccountOpen(true);
        }}
        onCloudSignOut={() => {
          if (serverUser) {
            serverAuthLogout().catch(() => {});
            setServerUser(null);
          }
          if (cloudUser) {
            signOutCloud().catch(() => {});
          }
        }}
        onClose={() => setSocialOpen(false)}
      />

      <SettingsModal
        open={settingsOpen && !isInsideHome}
        settings={settings}
        worldCode={worldCode}
        cloudUserEmail={activeAccountEmail}
        savedFriendCodes={savedFriendCodes}
        onChangeSettings={setSettings}
        onSaveWorldCode={handleSaveWorldCode}
        onJoinWorldCode={handleJoinWorldCode}
        onOpenAccount={() => {
          setSettingsOpen(false);
          setAccountOpen(true);
        }}
        onClose={() => setSettingsOpen(false)}
      />

      <AccountWorldModal
        open={accountOpen && !isInsideHome}
        worldCode={worldCode}
        cloudUserEmail={activeAccountEmail}
        cloudUserName={activeAccountName}
        authProvider={activeAuthProvider}
        savedFriendCodes={savedFriendCodes}
        onSignInServer={async (email, password) => {
          const user = await serverAuthLogin({ email, password });
          setServerUser(user);
          if (user.avatar) setAvatar((prev) => ({ ...prev, ...user.avatar }));
          if (user.progress) {
            setProgress((prev) => ({
              azureCoins:
                typeof user.progress?.azureCoins === 'number'
                  ? user.progress.azureCoins
                  : prev.azureCoins,
              ownedBuildings: Array.isArray(user.progress?.ownedBuildings)
                ? user.progress.ownedBuildings
                : prev.ownedBuildings,
              inventory: Array.isArray(user.progress?.inventory)
                ? user.progress.inventory
                : prev.inventory,
            }));
          }
          if (user.worldCode) setPersistedOwnWorldCode(user.worldCode);
          showToast(`Signed in to Mahigo Server as ${user.displayName}`);
        }}
        onSignUpServer={async (email, password, displayName) => {
          const user = await serverAuthRegister({ email, password, displayName, worldCode });
          setServerUser(user);
          await serverAuthSaveProfile({
            displayName: user.displayName,
            avatar,
            progress,
            worldCode,
          }).catch(() => {});
          showToast(`Created Mahigo Server account for ${user.displayName}`);
        }}
        onSignInEmail={async (email, password) => {
          await signInWithEmail(email, password);
          showToast('Signed in to Firebase Account');
        }}
        onSignUpEmail={async (email, password, displayName) => {
          await signUpWithEmail(email, password, displayName);
          showToast('Created Firebase Account');
        }}
        onSignInGoogle={async () => {
          await signInWithGoogle();
          showToast('Signed in with Google');
        }}
        onSignOut={async () => {
          if (serverUser) {
            await serverAuthLogout();
            setServerUser(null);
          }
          if (cloudUser) {
            await signOutCloud();
          }
          showToast('Signed out of Mahigo Account');
        }}
        onSaveWorldCode={handleSaveWorldCode}
        onJoinWorldCode={handleJoinWorldCode}
        onClose={() => setAccountOpen(false)}
      />

      <AboutModal
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        onOpenChangelog={() => {
          setMyLifeTvTab('changelog');
          setMyLifeTvOpen(true);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <MahigoWorldApp />
    </AppErrorBoundary>
  );
}
