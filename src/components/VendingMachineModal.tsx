import React from 'react';
import { Sparkles, X } from 'lucide-react';
import { AzureCoinIcon } from './AzureCoinIcon';
import { VENDING_ITEMS, type VendingItemDef } from '../game/worldData';
import { switchAudio } from '../audio/switchAudio';

interface VendingMachineModalProps {
  open: boolean;
  machineLabel: string;
  azureCoins: number;
  onBuyItem: (item: VendingItemDef) => void;
  onClose: () => void;
}

export const VendingMachineModal: React.FC<VendingMachineModalProps> = ({
  open,
  machineLabel,
  azureCoins,
  onBuyItem,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-4">
      <div
        role="dialog"
        aria-label={`Vending Machine ${machineLabel}`}
        data-testid="vending-machine-modal"
        className="w-full max-w-lg bg-slate-900 text-white rounded-2xl border-2 border-sky-400/60 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-sky-600 to-indigo-600">
          <div>
            <div className="text-[11px] font-bold tracking-widest uppercase text-sky-100">
              Mahigo Fresh Dispenser
            </div>
            <h2 className="font-display text-lg font-extrabold flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>{machineLabel}</span>
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/50 text-xs font-mono-num font-bold text-sky-200">
              <AzureCoinIcon className="w-4 h-4 shrink-0" />
              <span>{Math.round(azureCoins)} MhAC</span>
            </div>
            <button
              type="button"
              aria-label="Close Vending Machine"
              onClick={() => {
                switchAudio.playUiBack();
                onClose();
              }}
              className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[65vh] overflow-y-auto mahigo-scroll">
          {VENDING_ITEMS.map((item) => {
            const canAfford = azureCoins >= item.price;
            return (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-slate-800/90 border border-white/10 flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-start gap-2.5">
                  <span className="text-2xl leading-none mt-0.5">{item.icon}</span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white leading-tight">{item.name}</div>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">{item.description}</p>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid={`vending-buy-${item.id}`}
                  disabled={!canAfford}
                  onClick={() => {
                    onBuyItem(item);
                  }}
                  className={`w-full py-2 rounded-lg text-xs font-extrabold transition-colors ${
                    canAfford
                      ? 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                      : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {canAfford ? `Buy & Hold (${item.price} MhAC)` : `Need ${item.price} MhAC`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-2.5 bg-slate-950/70 border-t border-white/10 text-[11px] text-slate-300 text-center">
          Purchased drinks &amp; snacks go right into your hand — press <strong>[Q]</strong> to drink or eat!
        </div>
      </div>
    </div>
  );
};
