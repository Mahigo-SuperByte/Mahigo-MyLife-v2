import React, { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Heart,
  MessageCircle,
  Music,
  Smile,
  User,
  Volume2,
  VolumeX,
  Building2,
  Pause,
  Plane,
  RefreshCw,
  Settings,
  ArrowDownToLine,
  Clock,
  Film,
  Map as MapIcon,
  Tv,
} from 'lucide-react';
import { AzureCoinIcon } from './AzureCoinIcon';
import { getUiStrings } from '../game/i18n';
import type {
  CameraPOV,
  CarriedItemDef,
  DayCycleConfig,
  OstTrackId,
  PlayerAvatarConfig,
  PlayerCondition,
  PlayerProgress,
  WorldZone,
} from '../game/types';
import {
  BUILDINGS,
  COUNTRY_METADATA,
  DAY_CYCLE_PROFILES,
  OST_TRACKS,
  isHomeLikeZone,
  type InteractTarget,
} from '../game/worldData';
import { getExpressionName } from '../game/expressions';
import { switchAudio } from '../audio/switchAudio';

interface GameHUDProps {
  zone: WorldZone;
  pov: CameraPOV;
  avatar: PlayerAvatarConfig;
  progress: PlayerProgress;
  activeExpression: number;
  ostTrack: OstTrackId;
  musicSynced: boolean;
  muted: boolean;
  pointerLocked: boolean;
  onlineCount: number;
  interactTarget: InteractTarget | null;
  dayCycle: DayCycleConfig;
  timeSyncClock: boolean;
  condition: PlayerCondition;
  carriedItem: CarriedItemDef;
  actionToast: string | null;
  language: string;
  onTogglePov: () => void;
  onSelectTrack: (track: OstTrackId) => void;
  onToggleMute: () => void;
  onLockCursor: () => void;
  onOpenAvatarStudio: () => void;
  onOpenExpressions: () => void;
  onOpenSocial: () => void;
  onOpenBuildingsMap: () => void;
  onOpenTravel: () => void;
  onOpenSettings: () => void;
  onCycleDayPhase: () => void;
  onToggleTimeSyncClock: () => void;
  onTriggerEmote: (emote: 'love' | 'wink' | 'money' | 'cheeky') => void;
  onTriggerInteract: () => void;
  onUseCarriedItem: () => void;
  onCycleCarriedItem: () => void;
  onDropCarriedItem: () => void;
  onOpenCinema: () => void;
  onOpenMyLifeTv: () => void;
  mapOpen: boolean;
  onToggleMap: () => void;
  onPause: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  zone,
  pov,
  avatar,
  progress,
  activeExpression,
  ostTrack,
  musicSynced,
  muted,
  pointerLocked,
  onlineCount,
  interactTarget,
  dayCycle,
  timeSyncClock,
  condition,
  carriedItem,
  actionToast,
  language,
  onTogglePov,
  onSelectTrack,
  onToggleMute,
  onLockCursor,
  onOpenAvatarStudio,
  onOpenExpressions,
  onOpenSocial,
  onOpenBuildingsMap,
  onOpenTravel,
  onOpenSettings,
  onCycleDayPhase,
  onToggleTimeSyncClock,
  onTriggerEmote,
  onTriggerInteract,
  onUseCarriedItem,
  onCycleCarriedItem,
  onDropCarriedItem,
  onOpenCinema,
  onOpenMyLifeTv,
  mapOpen,
  onToggleMap,
  onPause,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const t = getUiStrings(language);

  // CRITICAL REQUIREMENT: Inside a Home or Apartment, NO UI and NO GUI!
  const isInsideHome = isHomeLikeZone(zone);
  if (isInsideHome) {
    return null;
  }

  const countryMeta = COUNTRY_METADATA[avatar.country] || { flag: '🌐' };
  const dayProfile = DAY_CYCLE_PROFILES[dayCycle.phase];

  const zoneTitle =
    zone === 'plaza'
      ? 'Mahigo Plaza'
      : BUILDINGS.find((b) => b.zone === zone)?.name || 'Building Interior';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4">
      {/* Top Perimeter Row — strictly fits viewport so Pause is NEVER pushed out */}
      <div className="w-full max-w-full flex items-start justify-between gap-2 flex-nowrap overflow-hidden">
        {/* Top-Left Identity & Azure Coins */}
        <div className="pointer-events-auto bg-slate-950/85 text-white px-2.5 sm:px-3 py-1.5 rounded-2xl border border-white/15 shadow-lg flex items-center gap-2 sm:gap-2.5 min-w-0 shrink">
          <button
            type="button"
            title="Travel across Mahigo Internationals (SAARC & ASEAN) & World"
            onClick={() => {
              switchAudio.playUiClick();
              onOpenTravel();
            }}
            className="flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg bg-sky-900/60 hover:bg-sky-800 text-sky-200 text-xs font-semibold border border-sky-400/30 transition-transform active:scale-95 whitespace-nowrap shrink-0"
          >
            <span className="text-base leading-none">{countryMeta.flag}</span>
            <span className="hidden xl:inline">{avatar.country}</span>
            <Plane className="w-3 h-3 text-sky-300" />
          </button>

          {/* FIXED WIDTH identity box + smooth right fade-out mask (NO truncate ellipsis!) */}
          <div
            data-testid="hud-identity-box"
            className="w-[128px] sm:w-[152px] shrink-0 overflow-hidden whitespace-nowrap [mask-image:linear-gradient(to_right,black_66%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_right,black_66%,transparent_100%)]"
            title={`${avatar.miiName} · #${activeExpression} ${getExpressionName(activeExpression)}`}
          >
            <div className="text-[11px] font-semibold text-sky-300 leading-tight whitespace-nowrap">
              {zoneTitle}
            </div>
            <div
              data-testid="hud-identity-expression"
              className="font-display text-sm font-bold leading-tight whitespace-nowrap"
            >
              {avatar.miiName} · #{activeExpression} {getExpressionName(activeExpression)}
            </div>
          </div>

          <div
            className="flex items-center gap-1.5 font-mono-num text-sm sm:text-base font-bold text-sky-300 shrink-0 whitespace-nowrap"
            title="Mahigo Azure Coins (MhAC / Mahir Azure Coins)"
          >
            <AzureCoinIcon className="w-5 h-5 shrink-0 drop-shadow-sm" />
            <span data-testid="azure-coins-value">{Math.round(progress.azureCoins)}</span>
            <span className="text-[11px] sm:text-xs text-sky-200 font-extrabold tracking-wide">MhAC</span>
          </div>
        </div>

        {/* Top-Right Camera POV, Day/Night Cycle, OST & Controls */}
        <div className="pointer-events-auto flex flex-nowrap items-center justify-end gap-1 sm:gap-1.5 shrink-0 min-w-0">
          {/* World Time Display & EWC Phase Cycler */}
          <button
            type="button"
            data-testid="hud-world-clock-btn"
            title={`World Time: ${dayProfile.label} (${dayCycle.timeLabel} ${dayCycle.clockMode === 'utc' ? (dayCycle.utcOffsetLabel ?? 'UTC') : 'EWC'}) · Click to cycle Day/Night in EWC`}
            onClick={() => {
              switchAudio.playUiClick();
              onCycleDayPhase();
            }}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-950/85 hover:bg-slate-900 text-white text-xs font-semibold border border-white/15 shadow-lg whitespace-nowrap shrink-0 transition-transform active:scale-95"
          >
            <span className="text-sm leading-none">{dayProfile.icon}</span>
            <span className="hidden xl:inline font-bold">{dayProfile.label}</span>
            <span className="text-[11px] text-sky-300 font-mono-num">{dayCycle.timeLabel}</span>
            <span
              className={`hidden sm:inline text-[10px] uppercase font-bold tracking-wider px-1 py-0.5 rounded border ${
                dayCycle.clockMode === 'utc'
                  ? 'text-emerald-400 bg-emerald-950/80 border-emerald-500/30'
                  : 'text-amber-300 bg-amber-950/80 border-amber-500/30'
              }`}
            >
              {dayCycle.clockMode === 'utc' ? (dayCycle.utcOffsetLabel ?? 'UTC') : 'EWC'}
            </span>
          </button>

          {/* Time Sync Clock Toggle (ON = Country UTC offset -> World Time, OFF = EWC -> World Time) */}
          <button
            type="button"
            data-testid="hud-time-sync-toggle"
            aria-pressed={timeSyncClock}
            aria-label={`Time Sync Clock: ${timeSyncClock ? `ON (${dayCycle.utcOffsetLabel ?? 'UTC'})` : 'OFF (EWC)'}`}
            title={
              timeSyncClock
                ? `Time Sync Clock ON (${dayCycle.utcOffsetLabel ?? 'UTC'} synced to World Time) · Click to switch to EWC (Easiest World Clock)`
                : 'Time Sync Clock OFF (EWC Easiest World Clock active) · Click to sync live country time to World Time'
            }
            onClick={() => {
              switchAudio.playUiClick();
              onToggleTimeSyncClock();
            }}
            className={`hidden md:inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs font-bold border shadow-lg whitespace-nowrap shrink-0 transition-colors active:scale-95 ${
              timeSyncClock
                ? 'bg-emerald-700/90 hover:bg-emerald-600 text-white border-emerald-400/40'
                : 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xl:inline">Sync:</span>
            <span>{timeSyncClock ? (dayCycle.utcOffsetLabel ?? 'UTC') : 'EWC'}</span>
          </button>

          <button
            type="button"
            data-testid="pov-toggle-btn"
            onClick={() => {
              switchAudio.playUiClick();
              onTogglePov();
            }}
            className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-950/85 hover:bg-slate-900 text-white text-xs font-semibold border border-white/15 shadow-lg whitespace-nowrap shrink-0"
          >
            <Camera className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>{pov.toUpperCase()}</span>
            <span className="hidden lg:inline">POV [V]</span>
          </button>

          <button
            type="button"
            title={pointerLocked ? 'Cursor Locked (Esc)' : 'Lock Cursor'}
            aria-label={pointerLocked ? 'Cursor Locked (Esc)' : 'Lock Cursor'}
            onClick={() => {
              switchAudio.playUiClick();
              onLockCursor();
            }}
            className={`hidden lg:inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs font-semibold border shadow-lg whitespace-nowrap shrink-0 ${
              pointerLocked
                ? 'bg-emerald-600 border-emerald-400 text-white'
                : 'bg-slate-950/85 hover:bg-slate-900 border-white/15 text-white'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="hidden xl:inline">{pointerLocked ? 'Locked (Esc)' : 'Lock'}</span>
          </button>

          <div className="hidden lg:flex items-center gap-1 bg-slate-950/85 text-white px-2 py-1.5 rounded-xl border border-white/15 shadow-lg shrink-0">
            <Music className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <select
              aria-label="Select Background OST Track"
              value={ostTrack}
              onChange={(e) => {
                switchAudio.playUiClick();
                onSelectTrack(e.target.value as OstTrackId);
              }}
              className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer w-[92px] xl:w-[126px]"
            >
              {OST_TRACKS.map((t) => (
                <option key={t.id} value={t.id} className="bg-slate-900 text-white">
                  {t.title}
                </option>
              ))}
            </select>
            {musicSynced && (
              <span className="hidden 2xl:inline text-[10px] font-bold uppercase tracking-wider text-sky-300 bg-sky-950/90 px-1 py-0.5 rounded border border-sky-400/30">
                Sync
              </span>
            )}
          </div>

          <button
            type="button"
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            onClick={onToggleMute}
            className="p-2 rounded-xl bg-slate-950/85 hover:bg-slate-900 text-white border border-white/15 shadow-lg shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-sky-400" />}
          </button>

          <button
            type="button"
            aria-label={t.settings}
            title={t.settings}
            onClick={() => {
              switchAudio.playUiClick();
              onOpenSettings();
            }}
            className="p-2 rounded-xl bg-slate-950/85 hover:bg-slate-900 text-white border border-white/15 shadow-lg shrink-0"
          >
            <Settings className="w-4 h-4 text-sky-300" />
          </button>

          <button
            type="button"
            data-testid="hud-pause-btn"
            aria-label="Pause Menu"
            title="Pause Menu"
            onClick={() => {
              switchAudio.playUiClick();
              onPause();
            }}
            className="p-2 rounded-xl bg-slate-950/85 hover:bg-slate-900 text-white border border-white/15 shadow-lg shrink-0"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center Minecraft-style subtle crosshair in 1st POV */}
      {pov === '1st' && (
        <div
          aria-hidden="true"
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        >
          <div className="w-4 h-0.5 bg-white/80 shadow" />
          <div className="w-0.5 h-4 bg-white/80 shadow mx-auto -mt-[9px]" />
        </div>
      )}

      {/* Center-Bottom Interact Prompt, Action Feedback, Carried Item + Condition Strip & Collapsible Dock */}
      <div className="flex flex-col items-center gap-2">
        {actionToast && (
          <div className="px-3.5 py-1.5 rounded-xl bg-slate-950/88 text-sky-200 text-xs font-semibold border border-sky-400/40 shadow-lg">
            {actionToast}
          </div>
        )}

        {zone === 'cinema' && (
          <button
            type="button"
            data-testid="open-cinema-btn"
            onClick={() => {
              switchAudio.playUiClick();
              onOpenCinema();
            }}
            className="pointer-events-auto inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-display font-bold text-sm shadow-xl border border-rose-300/60 transition-transform active:scale-95"
          >
            <Film className="w-4 h-4" />
            <span>Open Star Cineplex Screen & Snacks</span>
          </button>
        )}

        {interactTarget && (
          <button
            type="button"
            data-testid="interact-prompt-btn"
            onClick={onTriggerInteract}
            className={`pointer-events-auto px-5 py-2.5 rounded-xl font-display font-bold text-sm shadow-xl border-2 transition-transform active:scale-95 ${
              interactTarget.type === 'building_closed'
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-slate-900'
                : interactTarget.type === 'open_photo_booth'
                  ? 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white border-white'
                  : interactTarget.type === 'watch_cinema' ||
                      interactTarget.type === 'watch_mylife_tv' ||
                      interactTarget.type === 'watch_billboard'
                    ? 'bg-red-600 hover:bg-red-500 text-white border-white'
                    : interactTarget.type === 'ride_vehicle'
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-white'
                      : interactTarget.type === 'use_vending'
                        ? 'bg-violet-500 hover:bg-violet-400 text-white border-white'
                        : interactTarget.type === 'sit_seat'
                          ? 'bg-amber-300 hover:bg-amber-200 text-slate-950 border-white'
                          : 'bg-sky-500 hover:bg-sky-400 text-slate-950 border-white'
            }`}
          >
            {interactTarget.type === 'building_closed' ? '🔒 ' : '[E] '}
            {interactTarget.label}
          </button>
        )}

        {/* Carried Item + Condition compact strip */}
        {!dockCollapsed && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 bg-slate-950/85 text-white px-3 py-1.5 rounded-xl border border-white/15 shadow-lg text-xs">
            <div className="flex items-center gap-2 pr-2 border-r border-white/15">
              <span className="text-base leading-none">{carriedItem.icon}</span>
              <span className="font-semibold text-white whitespace-nowrap">{carriedItem.name}</span>
              <button
                type="button"
                data-testid="use-item-btn"
                onClick={onUseCarriedItem}
                className="px-2 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[11px] whitespace-nowrap"
              >
                [Q] {carriedItem.actionLabel}
              </button>
              <button
                type="button"
                title="Swap carried item [R]"
                aria-label="Swap Carried Item"
                onClick={() => {
                  switchAudio.playUiClick();
                  onCycleCarriedItem();
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold whitespace-nowrap"
              >
                <RefreshCw className="w-3 h-3" />
                <span>[R]</span>
              </button>
              {carriedItem.id !== 'none' && (
                <button
                  type="button"
                  data-testid="drop-item-btn"
                  title="Drop carried item [X]"
                  onClick={onDropCarriedItem}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border border-amber-400/30 text-[11px] font-semibold whitespace-nowrap"
                >
                  <ArrowDownToLine className="w-3 h-3" />
                  <span>[X] {t.drop}</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2.5 text-[11px] font-mono-num">
              <span className="inline-flex items-center gap-1 text-amber-300" title="Energy">
                <span>⚡</span>
                <span>{Math.round(condition.energy)}%</span>
              </span>
              <span className="inline-flex items-center gap-1 text-rose-300" title="Mood">
                <span>😊</span>
                <span>{Math.round(condition.mood)}%</span>
              </span>
              <span className="inline-flex items-center gap-1 text-sky-300" title="Hydration">
                <span>💧</span>
                <span>{Math.round(condition.hydration)}%</span>
              </span>
            </div>
          </div>
        )}

        {/* Collapse Handle */}
        <button
          type="button"
          onClick={() => {
            switchAudio.playUiClick();
            setDockCollapsed((prev) => !prev);
          }}
          className="pointer-events-auto inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-slate-950/80 text-white/90 text-[11px] font-semibold border border-white/15"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{dockCollapsed ? 'Show Controls' : 'Hide Dock'}</span>
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto hidden md:flex items-center gap-2 bg-slate-950/88 text-white px-3 py-2 rounded-2xl border border-white/15 shadow-2xl">
            <button
              type="button"
              onClick={() => {
                switchAudio.playUiClick();
                onOpenAvatarStudio();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-white/10 text-xs font-semibold whitespace-nowrap"
            >
              <User className="w-4 h-4 text-sky-400" />
              <span>{t.miiStudio}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                switchAudio.playUiClick();
                onOpenExpressions();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-white/10 text-xs font-semibold whitespace-nowrap"
            >
              <Smile className="w-4 h-4 text-amber-400" />
              <span>{t.expressions}</span>
            </button>

            <button
              type="button"
              onClick={() => onTriggerEmote('love')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-white/10 text-xs font-semibold whitespace-nowrap"
            >
              <Heart className="w-4 h-4 text-rose-400" />
              <span>{t.emote}</span>
            </button>

            <button
              type="button"
              data-testid="hud-map-toggle-btn"
              aria-pressed={mapOpen}
              onClick={() => {
                switchAudio.playUiClick();
                onToggleMap();
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                mapOpen
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'hover:bg-white/10 text-emerald-300'
              }`}
            >
              <MapIcon className="w-4 h-4" />
              <span>{mapOpen ? 'Hide Map [M]' : 'Map [M]'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                switchAudio.playUiClick();
                onOpenBuildingsMap();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-white/10 text-xs font-semibold whitespace-nowrap"
            >
              <Building2 className="w-4 h-4 text-emerald-400" />
              <span>{t.buildings}</span>
            </button>

            <button
              type="button"
              data-testid="hud-mylife-tv-btn"
              onClick={() => {
                switchAudio.playUiClick();
                onOpenMyLifeTv();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-white/10 text-xs font-semibold whitespace-nowrap text-red-300"
            >
              <Tv className="w-4 h-4 text-red-400" />
              <span>MyLife TV</span>
            </button>

            <button
              type="button"
              onClick={() => {
                switchAudio.playUiClick();
                onOpenTravel();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-white/10 text-xs font-semibold whitespace-nowrap text-sky-300"
            >
              <Plane className="w-4 h-4 text-sky-400" />
              <span>{t.travel}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                switchAudio.playUiClick();
                onOpenSocial();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t.chatCloud} ({onlineCount})</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
