import React, { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Coins,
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
} from 'lucide-react';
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
      {/* Top Perimeter Row */}
      <div className="flex items-start justify-between gap-2.5">
        {/* Top-Left Identity & Azure Coins */}
        <div className="pointer-events-auto bg-slate-950/85 text-white px-3.5 py-2 rounded-2xl border border-white/15 shadow-lg flex items-center gap-3 shrink-0">
          <button
            type="button"
            title="Travel between SAARC & World Countries"
            onClick={() => {
              switchAudio.playUiClick();
              onOpenTravel();
            }}
            className="flex items-center gap-1.5 px-2 py-1 -ml-1 rounded-lg bg-sky-900/60 hover:bg-sky-800 text-sky-200 text-xs font-semibold border border-sky-400/30 transition-transform active:scale-95 whitespace-nowrap"
          >
            <span className="text-base">{countryMeta.flag}</span>
            <span className="hidden sm:inline">{avatar.country}</span>
            <Plane className="w-3 h-3 text-sky-300 ml-0.5" />
          </button>

          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-sky-300 leading-tight whitespace-nowrap">
              {zoneTitle}
            </div>
            <div className="font-display text-sm font-bold leading-tight whitespace-nowrap truncate max-w-[165px]">
              {avatar.miiName} · #{activeExpression} {getExpressionName(activeExpression)}
            </div>
          </div>

          <div className="h-7 w-px bg-white/15 shrink-0" />
          <div className="flex items-center gap-1.5 font-mono-num text-base font-bold text-sky-300 shrink-0">
            <Coins className="w-4 h-4 text-amber-400" />
            <span data-testid="azure-coins-value">{Math.round(progress.azureCoins)}</span>
          </div>
        </div>

        {/* Top-Right Camera POV, Day/Night Cycle, OST & Controls */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
          {/* World Time Display & EWC Phase Cycler */}
          <button
            type="button"
            data-testid="hud-world-clock-btn"
            title={`World Time: ${dayProfile.label} (${dayCycle.timeLabel} ${dayCycle.clockMode === 'utc' ? (dayCycle.utcOffsetLabel ?? 'UTC') : 'EWC'}) · Click to cycle Day/Night in EWC`}
            onClick={() => {
              switchAudio.playUiClick();
              onCycleDayPhase();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-950/85 hover:bg-slate-900 text-white text-xs font-semibold border border-white/15 shadow-lg whitespace-nowrap transition-transform active:scale-95"
          >
            <span className="text-sm">{dayProfile.icon}</span>
            <span className="hidden sm:inline font-bold">{dayProfile.label}</span>
            <span className="text-[11px] text-sky-300 font-mono-num">{dayCycle.timeLabel}</span>
            <span
              className={`text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded border ${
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
            className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-bold border shadow-lg whitespace-nowrap transition-colors active:scale-95 ${
              timeSyncClock
                ? 'bg-emerald-700/90 hover:bg-emerald-600 text-white border-emerald-400/40'
                : 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Time Sync:</span>
            <span>{timeSyncClock ? (dayCycle.utcOffsetLabel ?? 'UTC') : 'EWC'}</span>
          </button>

          <button
            type="button"
            data-testid="pov-toggle-btn"
            onClick={() => {
              switchAudio.playUiClick();
              onTogglePov();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-950/85 hover:bg-slate-900 text-white text-xs font-semibold border border-white/15 shadow-lg whitespace-nowrap"
          >
            <Camera className="w-4 h-4 text-sky-400" />
            <span>{pov.toUpperCase()} POV [V]</span>
          </button>

          <button
            type="button"
            onClick={() => {
              switchAudio.playUiClick();
              onLockCursor();
            }}
            className={`hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border shadow-lg whitespace-nowrap ${
              pointerLocked
                ? 'bg-emerald-600 border-emerald-400 text-white'
                : 'bg-slate-950/85 hover:bg-slate-900 border-white/15 text-white'
            }`}
          >
            <Crosshair className="w-4 h-4 text-sky-400" />
            <span>{pointerLocked ? 'Cursor Locked (Esc)' : 'Lock Cursor'}</span>
          </button>

          <div className="hidden sm:flex items-center gap-1.5 bg-slate-950/85 text-white px-2.5 py-1.5 rounded-xl border border-white/15 shadow-lg">
            <Music className="w-3.5 h-3.5 text-sky-400" />
            <select
              aria-label="Select Background OST Track"
              value={ostTrack}
              onChange={(e) => {
                switchAudio.playUiClick();
                onSelectTrack(e.target.value as OstTrackId);
              }}
              className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer"
            >
              {OST_TRACKS.map((t) => (
                <option key={t.id} value={t.id} className="bg-slate-900 text-white">
                  {t.title}
                </option>
              ))}
            </select>
            {musicSynced && (
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300 bg-sky-950/90 px-1.5 py-0.5 rounded border border-sky-400/30">
                Sync
              </span>
            )}
          </div>

          <button
            type="button"
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            onClick={onToggleMute}
            className="p-2 rounded-xl bg-slate-950/85 hover:bg-slate-900 text-white border border-white/15 shadow-lg"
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
            className="p-2 rounded-xl bg-slate-950/85 hover:bg-slate-900 text-white border border-white/15 shadow-lg"
          >
            <Settings className="w-4 h-4 text-sky-300" />
          </button>

          <button
            type="button"
            aria-label="Pause Menu"
            onClick={() => {
              switchAudio.playUiClick();
              onPause();
            }}
            className="p-2 rounded-xl bg-slate-950/85 hover:bg-slate-900 text-white border border-white/15 shadow-lg"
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

        {interactTarget && (
          <button
            type="button"
            data-testid="interact-prompt-btn"
            onClick={onTriggerInteract}
            className={`pointer-events-auto px-5 py-2.5 rounded-xl font-display font-bold text-sm shadow-xl border-2 transition-transform active:scale-95 ${
              interactTarget.type === 'building_closed'
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-slate-900'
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
