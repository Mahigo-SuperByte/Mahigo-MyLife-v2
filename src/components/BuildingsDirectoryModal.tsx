import React from 'react';
import { X, Building2, Check, DoorOpen, Lock } from 'lucide-react';
import { AzureCoinIcon } from './AzureCoinIcon';
import { BUILDINGS, isBuildingClosedForSleep, isNpcSleepPhase } from '../game/worldData';
import type { BuildingDefinition, DayCyclePhase, PlayerProgress } from '../game/types';
import { switchAudio } from '../audio/switchAudio';

interface BuildingsDirectoryModalProps {
  open: boolean;
  dayPhase: DayCyclePhase;
  progress: PlayerProgress;
  onBuyBuilding: (building: BuildingDefinition) => { ok: boolean; reason?: string };
  onEnterBuilding: (building: BuildingDefinition) => void;
  onGoToPlayground: () => void;
  onClose: () => void;
}

export const BuildingsDirectoryModal: React.FC<BuildingsDirectoryModalProps> = ({
  open,
  dayPhase,
  progress,
  onBuyBuilding,
  onEnterBuilding,
  onGoToPlayground,
  onClose,
}) => {
  if (!open) return null;
  const sleepingTime = isNpcSleepPhase(dayPhase);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4">
      <div
        role="dialog"
        aria-label="Mahigo Buildings and Properties"
        className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-sky-400" />
            <h2 className="font-display text-lg font-bold">
              Mahigo Internationals Buildings &amp; Properties
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-sm font-mono-num font-bold text-sky-300">
              <AzureCoinIcon className="w-4 h-4 shrink-0" />
              {progress.azureCoins} MhAC
            </span>
            <button
              type="button"
              aria-label="Close Buildings Directory"
              onClick={() => {
                switchAudio.playUiBack();
                onClose();
              }}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {sleepingTime && (
          <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 text-amber-900 text-xs font-medium flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Nighttime Security: Staff locked shops &amp; landmarks against thieves while sleeping at NPC Apartments. Homes and NPC Apartments stay open!
            </span>
          </div>
        )}

        <div className="p-5 overflow-y-auto mahigo-scroll space-y-3">
          {/* Playable Kids Playground Shortcut Card */}
          <div className="p-4 rounded-xl border border-emerald-300 bg-emerald-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="w-3 h-3 rounded-full shrink-0 bg-emerald-500" />
                <span className="font-display text-base font-bold text-slate-900">
                  Kids Playground
                </span>
                <span className="text-xs text-emerald-700 font-semibold">· Swings · Slide · Seesaw · Merry-Go-Round · Sandbox</span>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Play on the swings, slide down the chute, spin on the merry-go-round, ride the seesaw, or build a sandcastle!
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                switchAudio.playUiClick();
                onClose();
                onGoToPlayground();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap shrink-0"
            >
              <DoorOpen className="w-3.5 h-3.5" />
              <span>Play in Playground</span>
            </button>
          </div>

          {BUILDINGS.map((b) => {
            const owned = progress.ownedBuildings.includes(b.id) || b.price === 0;
            const closedForNight = isBuildingClosedForSleep(b, dayPhase);
            return (
              <div
                key={b.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: b.accentColor }}
                    />
                    <span className="font-display text-base font-bold text-slate-900">
                      {b.name}
                    </span>
                    <span className="text-xs text-slate-500">· {b.subtitle}</span>
                    {closedForNight && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-md">
                        <Lock className="w-3 h-3" />
                        <span>Locked (Anti-Theft)</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{b.description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {owned ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg">
                      <Check className="w-3.5 h-3.5" />
                      <span>Owned</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const res = onBuyBuilding(b);
                        if (res.ok) switchAudio.playPurchaseFanfare();
                        else switchAudio.playUiBack();
                      }}
                      className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold whitespace-nowrap"
                    >
                      Buy ({b.price} MhAC)
                    </button>
                  )}

                  {closedForNight ? (
                    <button
                      type="button"
                      disabled
                      aria-label={`${b.name} Closed for Night`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-200 text-slate-600 text-xs font-semibold whitespace-nowrap cursor-not-allowed"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Closed (Sleep)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onEnterBuilding(b);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold whitespace-nowrap"
                    >
                      <DoorOpen className="w-3.5 h-3.5" />
                      <span>Enter 3D</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
