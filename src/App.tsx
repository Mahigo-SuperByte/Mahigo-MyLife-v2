import React, { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { MII_EXPRESSIONS } from './game/expressions';
import { MII_PRESETS } from './game/miiUtils';
import { purchaseBuildingDeed, purchaseShopItem } from './game/economy';
import type {
  BuildingDefinition,
  CameraPOV,
  CarriedItemId,
  ChatMessageItem,
  DayCycleConfig,
  DayCyclePhase,
  GameScreenState,
  OstTrackId,
  PlayerAvatarConfig,
  PlayerCondition,
  PlayerProgress,
  RemotePlayerState,
  ShopItem,
  WorldZone,
} from './game/types';
import {
  CARRIED_ITEMS,
  getCurrentDayCyclePhase,
  getSyncedTrackForPhase,
  type InteractTarget,
} from './game/worldData';
import { switchAudio } from './audio/switchAudio';
import {
  loadCloudPlayerProfile,
  saveCloudPlayerProfile,
  sendCloudChatMessage,
  signInWithGoogle,
  signOutCloud,
  subscribeAuth,
  subscribeCloudChat,
  subscribeCloudPlayers,
  type CloudPlayerData,
} from './services/firebase';
import { MultiplayerClient } from './services/multiplayer';
import { CustomCursor } from './components/CustomCursor';
import { TitleScreen } from './components/TitleScreen';
import { GameHUD } from './components/GameHUD';
import { MobileControls } from './components/MobileControls';
import { AvatarStudioModal } from './components/AvatarStudioModal';
import { ExpressionWheelModal } from './components/ExpressionWheelModal';
import { ShopDialogueModal } from './components/ShopDialogueModal';
import { SocialChatDrawer } from './components/SocialChatDrawer';
import { BuildingsDirectoryModal } from './components/BuildingsDirectoryModal';
import { TravelModal } from './components/TravelModal';
import {
  WorldCanvas,
  type MobileInputState,
  type WorldCanvasHandle,
} from './components/WorldCanvas';

const STORAGE_AVATAR_KEY = 'mahigo_mylife_avatar_v1';
const STORAGE_PROGRESS_KEY = 'mahigo_mylife_progress_v1';
const STORAGE_CLIENT_ID_KEY = 'mahigo_mylife_client_id_v1';
const STORAGE_FRIENDS_KEY = 'mahigo_mylife_friends_v1';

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
    shaderType: 'switch',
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
    const initial = getCurrentDayCyclePhase(new Date());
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

  const showToast = useCallback((msg: string) => {
    setActionToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setActionToast(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  // Modals & Drawers
  const [avatarStudioOpen, setAvatarStudioOpen] = useState(false);
  const [expressionsOpen, setExpressionsOpen] = useState(false);
  const [activeNpcId, setActiveNpcId] = useState<string | null>(null);
  const [socialOpen, setSocialOpen] = useState(false);
  const [buildingsOpen, setBuildingsOpen] = useState(false);
  const [travelOpen, setTravelOpen] = useState(false);

  // Day/Night World Cycle synced to real local Date & Time
  const [dayCycle, setDayCycle] = useState<DayCycleConfig>(() => {
    const initial = getCurrentDayCyclePhase(new Date());
    return { phase: initial.phase, syncRealTime: true, timeLabel: initial.timeLabel };
  });

  useEffect(() => {
    if (!dayCycle.syncRealTime) return;
    const syncNow = () => {
      const next = getCurrentDayCyclePhase(new Date());
      setDayCycle((prev) =>
        prev.syncRealTime
          ? { phase: next.phase, syncRealTime: true, timeLabel: next.timeLabel }
          : prev,
      );
    };
    syncNow();
    const id = window.setInterval(syncNow, 30000);
    return () => window.clearInterval(id);
  }, [dayCycle.syncRealTime]);

  const handleCycleDayPhase = useCallback(() => {
    const order: DayCyclePhase[] = ['day', 'sunset', 'night', 'midnight', 'dawn', 'sunrise'];
    const defaultLabels: Record<DayCyclePhase, string> = {
      dawn: '06:00',
      sunrise: '07:30',
      day: '12:00',
      sunset: '18:15',
      night: '21:00',
      midnight: '01:30',
    };
    setMusicSynced(true);
    setDayCycle((prev) => {
      if (prev.syncRealTime) {
        const nextIdx = (order.indexOf(prev.phase) + 1) % order.length;
        const nextPhase = order[nextIdx];
        return { phase: nextPhase, syncRealTime: false, timeLabel: defaultLabels[nextPhase] };
      }
      const idx = order.indexOf(prev.phase);
      if (idx === order.length - 1) {
        const live = getCurrentDayCyclePhase(new Date());
        return { phase: live.phase, syncRealTime: true, timeLabel: live.timeLabel };
      }
      const nextPhase = order[idx + 1];
      return { phase: nextPhase, syncRealTime: false, timeLabel: defaultLabels[nextPhase] };
    });
  }, []);

  // Mobile touch detection
  const [isTouchViewport, setIsTouchViewport] = useState(false);
  useEffect(() => {
    const check = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches;
      const narrow = window.innerWidth < 768;
      setIsTouchViewport(Boolean(coarse || narrow));
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // Cloud Auth & Multiplayer State
  const [cloudUser, setCloudUser] = useState<User | null>(null);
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
  const mobileInputRef = useRef<MobileInputState>({ moveX: 0, moveY: 0, sprint: false });
  const mpClientRef = useRef<MultiplayerClient | null>(null);

  const isInsideHome = zone === 'home' || zone === 'apartment_2a' || zone === 'apartment_1b';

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

  // Automatically close any UI modal/drawer when entering Home or Apartment (No UI inside Home!)
  useEffect(() => {
    if (isInsideHome) {
      setAvatarStudioOpen(false);
      setExpressionsOpen(false);
      setActiveNpcId(null);
      setSocialOpen(false);
      setBuildingsOpen(false);
      setTravelOpen(false);
    }
  }, [isInsideHome]);

  // Music Sync: Night/Midnight -> Night Market Lanterns, Day/Dawn/Sunrise/Sunset -> Mahigo Plaza Breeze, Home -> Cozy Home Lounge
  useEffect(() => {
    if (!musicSynced) return;
    const synced = getSyncedTrackForPhase(dayCycle.phase, zone);
    setOstTrack(synced);
    switchAudio.setTrack(synced);
  }, [dayCycle.phase, zone, musicSynced]);

  // Re-enable Music Sync whenever the player changes zone or world day phase
  useEffect(() => {
    setMusicSynced(true);
  }, [zone]);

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

  // Start/pause Switch OST based on screenState
  useEffect(() => {
    if (screenState === 'playing') {
      switchAudio.startMusic();
    } else {
      switchAudio.pauseMusic();
    }
  }, [screenState]);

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
        ).catch(() => {});
      }
    }, 1400);

    return () => window.clearTimeout(timer);
  }, [avatar, progress, zone, activeExpression, cloudUser, localClientId]);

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
  }, []);

  // Global hotkeys (Title Enter/Space start, Pause Esc/P, Expression hotkeys 1-9/0)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (screenState === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        if (!avatarStudioOpen) {
          e.preventDefault();
          handleStartWorld();
        }
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (avatarStudioOpen || expressionsOpen || activeNpcId || socialOpen || buildingsOpen || travelOpen) {
          setAvatarStudioOpen(false);
          setExpressionsOpen(false);
          setActiveNpcId(null);
          setSocialOpen(false);
          setBuildingsOpen(false);
          setTravelOpen(false);
          return;
        }
        if (e.code === 'KeyP' && screenState !== 'title') {
          setScreenState((prev) => (prev === 'playing' ? 'paused' : 'playing'));
        }
        return;
      }

      if (screenState === 'playing') {
        const matched = MII_EXPRESSIONS.find((exp) => exp.hotkey === e.key);
        if (matched) {
          setManualExpression((prev) => (prev === matched.index ? null : matched.index));
        } else if (e.code === 'Backquote') {
          setManualExpression(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screenState,
    avatarStudioOpen,
    expressionsOpen,
    activeNpcId,
    socialOpen,
    buildingsOpen,
    travelOpen,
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
    if (item.category === 'food') {
      const matchedProp = CARRIED_ITEMS.find((ci) => ci.shopItemId === item.id);
      if (matchedProp) {
        setAvatar((prev) => ({ ...prev, carriedItemId: matchedProp.id }));
      }
    }
    if (outcome.ok) {
      worldHandleRef.current?.triggerAction('purchase', 2.0);
      showToast(`Purchased ${item.name}!`);
    }
    return outcome;
  }, [showToast]);

  const unlockedCarriedItems = useMemo(
    () =>
      CARRIED_ITEMS.filter(
        (item) => item.starter || (item.shopItemId ? progress.inventory.includes(item.shopItemId) : false),
      ),
    [progress.inventory],
  );

  const activeCarriedItem = useMemo(() => {
    const id = avatar.carriedItemId ?? 'bubble_tea';
    return unlockedCarriedItems.find((i) => i.id === id) || CARRIED_ITEMS[0];
  }, [avatar.carriedItemId, unlockedCarriedItems]);

  const handleCycleCarriedItem = useCallback(() => {
    const currentIdx = unlockedCarriedItems.findIndex((i) => i.id === activeCarriedItem.id);
    const nextItem = unlockedCarriedItems[(currentIdx + 1) % unlockedCarriedItems.length];
    if (!nextItem) return;
    setAvatar((prev) => ({ ...prev, carriedItemId: nextItem.id }));
    showToast(`Carrying ${nextItem.icon} ${nextItem.name}`);
  }, [unlockedCarriedItems, activeCarriedItem.id, showToast]);

  const handleUseCarriedItem = useCallback(() => {
    const item = activeCarriedItem;
    const actionMap: Record<CarriedItemId, Parameters<NonNullable<WorldCanvasHandle>['triggerAction']>[0]> = {
      bubble_tea: 'sip',
      mango_lassi: 'sip',
      biryani_box: 'eat',
      matcha_mochi: 'eat',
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
        dayCycle={dayCycle}
        mobileInputRef={mobileInputRef}
        worldHandleRef={worldHandleRef}
        onCoinCollected={(amount) =>
          setProgress((prev) => ({ ...prev, azureCoins: prev.azureCoins + amount }))
        }
        onInteractTargetChange={setInteractTarget}
        onZoneChange={setZone}
        onTalkNpc={setActiveNpcId}
        onOpenTravel={() => setTravelOpen(true)}
        onActiveExpressionChange={setActiveExpression}
        onPointerLockChange={setPointerLocked}
        onMiiSourceResolved={setHeadSource}
        onTogglePov={handleTogglePov}
        onUseCarriedItem={handleUseCarriedItem}
        onCycleCarriedItem={handleCycleCarriedItem}
        onStateBroadcast={(netState) => {
          mpClientRef.current?.sendState({
            ...netState,
            avatar,
          });
        }}
      />

      {screenState === 'title' && (
        <TitleScreen
          country={avatar.country}
          miiName={avatar.miiName}
          miiSourceId={avatar.miiSourceId}
          onCountryChange={(country) => setAvatar((prev) => ({ ...prev, country }))}
          onOpenAvatarStudio={() => setAvatarStudioOpen(true)}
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
            condition={condition}
            carriedItem={activeCarriedItem}
            actionToast={actionToast}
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
            onCycleDayPhase={handleCycleDayPhase}
            onTriggerEmote={(em) => worldHandleRef.current?.triggerEmote(em)}
            onTriggerInteract={() => worldHandleRef.current?.triggerInteract()}
            onUseCarriedItem={handleUseCarriedItem}
            onCycleCarriedItem={handleCycleCarriedItem}
            onPause={() => setScreenState('paused')}
          />

          <MobileControls
            visible={isTouchViewport && !isInsideHome}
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
            <h2 className="font-display text-2xl font-bold text-slate-900">Mahigo MyLife Paused</h2>
            <p className="text-xs text-slate-500">
              {avatar.miiName} · {avatar.country} · {progress.azureCoins} Azure Coins
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  switchAudio.playUiClick();
                  setScreenState('playing');
                }}
                className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-semibold text-sm"
              >
                Resume World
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
                Mii Avatar Studio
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
                Return to Title
              </button>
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
        onSelectExpression={(idx) => setManualExpression(idx)}
        onClose={() => setExpressionsOpen(false)}
      />

      <ShopDialogueModal
        npcId={!isInsideHome ? activeNpcId : null}
        progress={progress}
        onBuyItem={handleBuyItem}
        onBuyBuilding={handleBuyBuilding}
        onEnterBuilding={(b) => worldHandleRef.current?.enterZone(b.zone)}
        onClose={() => setActiveNpcId(null)}
      />

      <BuildingsDirectoryModal
        open={buildingsOpen && !isInsideHome}
        progress={progress}
        onBuyBuilding={handleBuyBuilding}
        onEnterBuilding={(b) => worldHandleRef.current?.enterZone(b.zone)}
        onClose={() => setBuildingsOpen(false)}
      />

      <TravelModal
        open={travelOpen && !isInsideHome}
        activeCountry={avatar.country}
        onSelectCountry={(country) => {
          setAvatar((prev) => ({ ...prev, country }));
          worldHandleRef.current?.triggerAction('travel', 2.0);
          showToast(`Arrived in ${country}!`);
        }}
        onClose={() => setTravelOpen(false)}
      />

      <SocialChatDrawer
        open={socialOpen && !isInsideHome}
        localDisplayName={avatar.miiName || avatar.displayName}
        localCountry={avatar.country}
        netStatus={netStatus}
        cloudUserEmail={cloudUser?.email || null}
        remotePlayers={remotePlayers}
        cloudDirectory={cloudDirectory}
        messages={chatMessages}
        friends={friends}
        onAddFriend={handleAddFriend}
        onSendMessage={handleSendMessage}
        onCloudSignIn={() => {
          signInWithGoogle().catch(() => {});
        }}
        onCloudSignOut={() => {
          signOutCloud().catch(() => {});
        }}
        onClose={() => setSocialOpen(false)}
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
