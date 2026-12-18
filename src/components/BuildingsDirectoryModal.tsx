import React from 'react';
import { X, Building2, Coins, Check, DoorOpen } from 'lucide-react';
import { BUILDINGS } from '../game/worldData';
import type { BuildingDefinition, PlayerProgress } from '../game/types';
import { switchAudio } from '../audio/switchAudio';

interface BuildingsDirectoryModalProps {
  open: boolean;
  progress: PlayerProgress;
  onBuyBuilding: (building: BuildingDefinition) => { ok: boolean; reason?: string };
  onEnterBuilding: (building: BuildingDefinition) => void;
  onClose: () => void;
}

export const BuildingsDirectoryModal: React.FC<BuildingsDirectoryModalProps> = ({
  open,
  progress,
  onBuyBuilding,
  onEnterBuilding,
  onClose,
}) => {
  if (!open) return null;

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
            <span className="inline-flex items-center gap-1 text-sm font-mono-num font-bold text-sky-300">
              <Coins className="w-4 h-4 text-amber-400" />
              {progress.azureCoins} AC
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

        <div className="p-5 overflow-y-auto mahigo-scroll space-y-3">
          {BUILDINGS.map((b) => {
            const owned = progress.ownedBuildings.includes(b.id) || b.price === 0;
            return (
              <div
                key={b.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: b.accentColor }}
                    />
                    <span className="font-display text-base font-bold text-slate-900">
                      {b.name}
                    </span>
                    <span className="text-xs text-slate-500">· {b.subtitle}</span>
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
                      Buy ({b.price} AC)
                    </button>
                  )}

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
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
