import Peer, { type DataConnection } from 'peerjs';
import type { ChatMessageItem, PlayerAvatarConfig, PvpHitEvent, RemotePlayerState, WorldZone } from '../game/types';

export interface MultiplayerCallbacks {
  onStatusChange: (status: {
    wsConnected: boolean;
    peerReady: boolean;
    peerId: string | null;
    onlineInternet: boolean;
  }) => void;
  onPlayersChange: (players: RemotePlayerState[]) => void;
  onChatMessage: (message: ChatMessageItem) => void;
  onPvpHit?: (hit: PvpHitEvent) => void;
}

/**
 * Dual-layer real-time multiplayer transport:
 * 1. Authoritative WebSocket Server (/ws on Express port 3000) + Server Cloud Directory
 * 2. PeerJS WebRTC DataChannel mesh for direct peer-to-peer low-latency state & friend chat
 * Requires active internet / server connection for multiplayer.
 */
export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private peer: Peer | null = null;
  private peerConnections = new Map<string, DataConnection>();
  private playersMap = new Map<string, RemotePlayerState>();
  private peerId: string | null = null;
  private wsConnected = false;
  private peerReady = false;
  private localId: string;
  private callbacks: MultiplayerCallbacks;
  private reconnectTimer: number | null = null;
  private lastJoinPayload: RemotePlayerState | null = null;
  private disposed = false;

  constructor(localId: string, callbacks: MultiplayerCallbacks) {
    this.localId = localId;
    this.callbacks = callbacks;
  }

  public connect(initialPlayer: RemotePlayerState) {
    this.disposed = false;
    this.lastJoinPayload = initialPlayer;
    this.emitStatus();
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return;
    }
    this.connectWebSocket();
    this.initPeerJs();
  }

  private emitStatus() {
    this.callbacks.onStatusChange({
      wsConnected: this.wsConnected,
      peerReady: this.peerReady,
      peerId: this.peerId,
      onlineInternet: typeof navigator === 'undefined' ? true : navigator.onLine,
    });
  }

  private connectWebSocket() {
    if (this.disposed || typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        this.wsConnected = true;
        this.emitStatus();
        if (this.lastJoinPayload) {
          ws.send(
            JSON.stringify({
              type: 'join',
              player: { ...this.lastJoinPayload, peerId: this.peerId || undefined },
            }),
          );
        }
      };

      ws.onmessage = (event) => {
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(String(event.data));
        } catch {
          return;
        }
        const type = String(data.type || '');
        if (type === 'init') {
          const list = Array.isArray(data.players) ? (data.players as RemotePlayerState[]) : [];
          for (const p of list) {
            if (p.id && p.id !== this.localId) {
              this.playersMap.set(p.id, p);
              this.maybeDialPeer(p.peerId);
            }
          }
          this.callbacks.onPlayersChange(Array.from(this.playersMap.values()));

          const chatList = Array.isArray(data.chat) ? (data.chat as ChatMessageItem[]) : [];
          for (const msg of chatList) {
            this.callbacks.onChatMessage({ ...msg, source: 'ws' });
          }
        } else if (type === 'player:join' || type === 'player:state') {
          const p = data.player as RemotePlayerState | undefined;
          if (p && p.id && p.id !== this.localId) {
            this.playersMap.set(p.id, p);
            this.maybeDialPeer(p.peerId);
            this.callbacks.onPlayersChange(Array.from(this.playersMap.values()));
          }
        } else if (type === 'player:leave') {
          const id = String(data.playerId || '');
          if (id) {
            this.playersMap.delete(id);
            this.callbacks.onPlayersChange(Array.from(this.playersMap.values()));
          }
        } else if (type === 'chat:message') {
          const msg = data.message as ChatMessageItem | undefined;
          if (msg) {
            this.callbacks.onChatMessage({ ...msg, source: 'ws' });
          }
        } else if (type === 'pvp:hit') {
          const hit = data.hit as PvpHitEvent | undefined;
          if (hit) {
            this.callbacks.onPvpHit?.(hit);
          }
        }
      };

      ws.onclose = () => {
        this.wsConnected = false;
        this.emitStatus();
        if (!this.disposed && this.reconnectTimer === null) {
          this.reconnectTimer = window.setTimeout(() => {
            this.reconnectTimer = null;
            this.connectWebSocket();
          }, 3000);
        }
      };

      ws.onerror = () => {
        this.wsConnected = false;
        this.emitStatus();
      };
    } catch {
      this.wsConnected = false;
      this.emitStatus();
    }
  }

  private initPeerJs() {
    if (this.peer || this.disposed) return;
    try {
      const safeId = `mahigo-${this.localId.replace(/[^a-zA-Z0-9_-]/g, '')}-${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      const peer = new Peer(safeId, { debug: 0 });
      this.peer = peer;

      peer.on('open', (id) => {
        this.peerId = id;
        this.peerReady = true;
        this.emitStatus();
        // Dial any existing peers we already discovered
        for (const p of this.playersMap.values()) {
          this.maybeDialPeer(p.peerId);
        }
      });

      peer.on('connection', (conn) => {
        this.attachPeerConnection(conn);
      });

      peer.on('error', () => {
        this.peerReady = false;
        this.emitStatus();
      });
    } catch {
      this.peerReady = false;
      this.emitStatus();
    }
  }

  private maybeDialPeer(remotePeerId?: string, force = false) {
    if (!this.peer || !this.peerReady || !remotePeerId) return;
    if (remotePeerId === this.peerId || this.peerConnections.has(remotePeerId)) return;
    // Deterministic initiator tie-breaker so only one side dials unless explicitly joining via World Code
    if (!force && (this.peerId || '') > remotePeerId) return;
    try {
      const conn = this.peer.connect(remotePeerId, { reliable: force });
      this.attachPeerConnection(conn);
    } catch {
      // ignore peer dial errors
    }
  }

  public connectToFriendPeer(peerCode: string): { ok: boolean; message: string } {
    const target = peerCode.trim();
    if (!target) return { ok: false, message: 'Enter a valid World Code.' };
    if (target === this.peerId) {
      return { ok: false, message: 'That is your own World Code!' };
    }
    if (!this.peer || !this.peerReady) {
      return { ok: false, message: 'PeerJS is still connecting—try again in a moment.' };
    }
    this.maybeDialPeer(target, true);
    return { ok: true, message: `Joining friend peer ${target}...` };
  }

  private attachPeerConnection(conn: DataConnection) {
    this.peerConnections.set(conn.peer, conn);
    conn.on('data', (raw) => {
      if (!raw || typeof raw !== 'object') return;
      const pkt = raw as { type?: string; player?: RemotePlayerState; message?: ChatMessageItem };
      if (pkt.type === 'peer:state' && pkt.player && pkt.player.id !== this.localId) {
        this.playersMap.set(pkt.player.id, pkt.player);
        this.callbacks.onPlayersChange(Array.from(this.playersMap.values()));
      } else if (pkt.type === 'peer:chat' && pkt.message) {
        this.callbacks.onChatMessage({ ...pkt.message, source: 'peer' });
      } else if (pkt.type === 'peer:pvp_hit' && (pkt as any).hit) {
        this.callbacks.onPvpHit?.((pkt as any).hit);
      }
    });
    conn.on('close', () => {
      this.peerConnections.delete(conn.peer);
    });
    conn.on('error', () => {
      this.peerConnections.delete(conn.peer);
    });
  }

  public sendState(state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    expression: number;
    zone: WorldZone;
    isMoving: boolean;
    isSprinting: boolean;
    isJumping: boolean;
    isSneaking?: boolean;
    avatar: PlayerAvatarConfig;
  }) {
    const payload = {
      type: 'state',
      x: state.x,
      y: state.y,
      z: state.z,
      yaw: state.yaw,
      expression: state.expression,
      zone: state.zone,
      isMoving: state.isMoving,
      isSprinting: state.isSprinting,
      isJumping: state.isJumping,
      isSneaking: Boolean(state.isSneaking),
      shirtColor: state.avatar.shirtColor,
      pantsColor: state.avatar.pantsColor,
      outfitStyle: state.avatar.outfitStyle,
      accessoryId: state.avatar.accessoryId,
      miiStoreData: state.avatar.miiStoreData,
      miiName: state.avatar.miiName,
      displayName: state.avatar.displayName,
      country: state.avatar.country,
      carriedItemId: state.avatar.carriedItemId,
      peerId: this.peerId || undefined,
    };

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }

    const fullPeerPlayer: RemotePlayerState = {
      id: this.localId,
      displayName: state.avatar.displayName,
      country: state.avatar.country,
      miiName: state.avatar.miiName,
      miiStoreData: state.avatar.miiStoreData,
      shirtColor: state.avatar.shirtColor,
      pantsColor: state.avatar.pantsColor,
      outfitId: state.avatar.outfitId,
      outfitStyle: state.avatar.outfitStyle,
      accessoryId: state.avatar.accessoryId,
      x: state.x,
      y: state.y,
      z: state.z,
      yaw: state.yaw,
      expression: state.expression,
      zone: state.zone,
      isMoving: state.isMoving,
      isSprinting: state.isSprinting,
      isJumping: state.isJumping,
      isSneaking: Boolean(state.isSneaking),
      carriedItemId: state.avatar.carriedItemId,
      peerId: this.peerId || undefined,
      updatedAt: Date.now(),
    };
    this.lastJoinPayload = fullPeerPlayer;

    for (const conn of this.peerConnections.values()) {
      if (conn.open) {
        conn.send({ type: 'peer:state', player: fullPeerPlayer });
      }
    }
  }

  public sendChat(message: ChatMessageItem) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'chat', message }));
    }
    for (const conn of this.peerConnections.values()) {
      if (conn.open) {
        conn.send({ type: 'peer:chat', message });
      }
    }
  }

  public sendPvpHit(hit: PvpHitEvent) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'pvp:hit', hit }));
    }
    for (const conn of this.peerConnections.values()) {
      if (conn.open) {
        conn.send({ type: 'peer:pvp_hit', hit });
      }
    }
  }

  public getPeerId(): string | null {
    return this.peerId;
  }

  public disconnect() {
    this.disposed = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    try {
      this.ws?.close();
    } catch {
      // ignore
    }
    this.ws = null;
    for (const conn of this.peerConnections.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.peerConnections.clear();
    try {
      this.peer?.destroy();
    } catch {
      // ignore
    }
    this.peer = null;
    this.wsConnected = false;
    this.peerReady = false;
  }
}
