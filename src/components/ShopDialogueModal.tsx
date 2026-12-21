import React, { useEffect, useState } from 'react';
import { X, Building2, ShoppingBag, Check, Volume2, Lock } from 'lucide-react';
import { AzureCoinIcon } from './AzureCoinIcon';
import {
  BUILDINGS,
  NPCS,
  SHOP_ITEMS,
  getNpcResidenceInfo,
  isBuildingClosedForSleep,
} from '../game/worldData';
import type { BuildingDefinition, DayCyclePhase, PlayerProgress, ShopItem } from '../game/types';
import { switchAudio } from '../audio/switchAudio';
import { pickTtsVoiceForNpc, speakMiiText, stopMiiSpeech } from '../services/miiTts';

interface ShopDialogueModalProps {
  npcId: string | null;
  dayPhase: DayCyclePhase;
  progress: PlayerProgress;
  onBuyItem: (item: ShopItem) => { ok: boolean; reason?: string };
  onBuyBuilding: (building: BuildingDefinition) => { ok: boolean; reason?: string };
  onEnterBuilding: (building: BuildingDefinition) => void;
  onClose: () => void;
}

export const ShopDialogueModal: React.FC<ShopDialogueModalProps> = ({
  npcId,
  dayPhase,
  progress,
  onBuyItem,
  onBuyBuilding,
  onEnterBuilding,
  onClose,
}) => {
  const npc = NPCS.find((n) => n.id === npcId) || null;
  const [typedText, setTypedText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    if (!npc) {
      setIsSpeaking(false);
      return;
    }
    let cancelled = false;
    setTypedText('');
    setFeedback(null);
    let idx = 0;
    const text = npc.greeting;
    const voice = pickTtsVoiceForNpc(npc);

    // Automatically speak greeting using lazypy.ro TTS (no Web Speech API) when E opens dialogue
    void speakMiiText(text, voice, (speaking) => {
      if (!cancelled) setIsSpeaking(speaking);
    });

    const timer = window.setInterval(() => {
      idx += 2;
      setTypedText(text.slice(0, idx));
      if (idx >= text.length) window.clearInterval(timer);
    }, 24);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      setIsSpeaking(false);
      stopMiiSpeech();
    };
  }, [npc]);

  if (!npc) return null;

  const building = npc.buildingId
    ? BUILDINGS.find((b) => b.id === npc.buildingId) || null
    : null;
  const items = npc.buildingId
    ? SHOP_ITEMS.filter((i) => i.buildingId === npc.buildingId)
    : [];
  const purchasableProperties = npc.id === 'npc-guide'
    ? BUILDINGS.filter((b) => b.price > 0)
    : building
      ? [building]
      : [];

  return (
    <div className="fixed inset-0 z-40 flex items-end md:items-center justify-center bg-slate-950/50 p-4">
      <div
        role="dialog"
        aria-label={`Dialogue with ${npc.name}`}
        className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        {/* Nintendo-style Character Dialogue Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-sky-400">{npc.role}</div>
            <h2 className="font-display text-lg font-bold">{npc.name}</h2>
            {(() => {
              const res = getNpcResidenceInfo(npc);
              return (
                <div
                  data-testid="npc-residence-badge"
                  className={`mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                    res.isBuildingResident
                      ? 'bg-amber-950/80 text-amber-300 border-amber-400/40'
                      : res.isFamilyHome
                        ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40'
                        : 'bg-indigo-950/80 text-indigo-300 border-indigo-400/40'
                  }`}
                >
                  <span>{res.isBuildingResident ? '🏪' : res.isFamilyHome ? '🏠' : '🏢'}</span>
                  <span>
                    {res.isBuildingResident
                      ? `Lives inside: ${res.homeLabel}`
                      : `Lives in: ${res.homeLabel}`}
                  </span>
                </div>
              );
            })()}
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-sm font-mono-num font-bold text-sky-300">
              <AzureCoinIcon className="w-4 h-4 shrink-0" />
              <span>{progress.azureCoins} MhAC</span>
            </div>
            <button
              type="button"
              aria-label="Close Dialogue"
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

        {/* Speech Bubble */}
        <div className="px-6 py-4 bg-sky-50 border-b border-sky-100">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm text-slate-800 leading-relaxed min-h-[3rem] flex-1">{typedText}</p>
            <button
              type="button"
              onClick={() => {
                void speakMiiText(npc.greeting, pickTtsVoiceForNpc(npc), setIsSpeaking);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold shrink-0 ${
                isSpeaking
                  ? 'bg-sky-500 border-sky-500 text-white'
                  : 'bg-white hover:bg-sky-100 border-sky-200 text-sky-700'
              }`}
              title="Speak with Mii TTS (lazypy.ro)"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{isSpeaking ? 'Speaking...' : 'Speak'}</span>
            </button>
          </div>
          {feedback && (
            <p className="mt-2 text-xs font-semibold text-sky-700">{feedback}</p>
          )}
        </div>

        <div className="p-5 overflow-y-auto mahigo-scroll space-y-5">
          {/* Shop Merchandise */}
          {items.length > 0 && (
            <div>
              <h3 className="text-xs font-bold text-slate-500 mb-2.5 flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Store Catalog</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {items.map((item) => {
                  const owned = progress.inventory.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900">{item.name}</span>
                          <span className="text-xs font-mono-num font-bold text-sky-600">
                            {item.price} MhAC
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{item.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const res = onBuyItem(item);
                          if (res.ok) {
                            switchAudio.playPurchaseFanfare();
                            setFeedback(
                              item.shirtColor
                                ? `Purchased & equipped ${item.name}!`
                                : `Purchased ${item.name}!`,
                            );
                          } else {
                            switchAudio.playUiBack();
                            setFeedback(res.reason || 'Cannot purchase.');
                          }
                        }}
                        className="w-full py-2 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold"
                      >
                        {owned && item.category === 'outfit'
                          ? 'Re-Equip Outfit'
                          : `Buy (${item.price} MhAC)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Building / Apartment Deed Purchase */}
          {purchasableProperties.length > 0 && (
            <div>
              <h3 className="text-xs font-bold text-slate-500 mb-2.5 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" />
                <span>Buildings &amp; Apartments for Sale (MhAC)</span>
              </h3>
              <div className="space-y-2.5">
                {purchasableProperties.map((prop) => {
                  const owned = progress.ownedBuildings.includes(prop.id);
                  return (
                    <div
                      key={prop.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {prop.name} · {prop.subtitle}
                        </div>
                        <p className="text-xs text-slate-600">{prop.description}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {owned ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 px-3 py-1.5 bg-emerald-50 rounded-lg">
                            <Check className="w-3.5 h-3.5" />
                            <span>Owned</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const res = onBuyBuilding(prop);
                              if (res.ok) {
                                switchAudio.playPurchaseFanfare();
                                setFeedback(`Congratulations! You now own ${prop.name}!`);
                              } else {
                                switchAudio.playUiBack();
                                setFeedback(res.reason || 'Insufficient MhAC.');
                              }
                            }}
                            className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold whitespace-nowrap"
                          >
                            Buy Deed ({prop.price} MhAC)
                          </button>
                        )}
                        {isBuildingClosedForSleep(prop, dayPhase) ? (
                          <button
                            type="button"
                            disabled
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-200 text-slate-500 text-xs font-semibold whitespace-nowrap cursor-not-allowed"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>Closed</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onEnterBuilding(prop);
                            }}
                            className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold whitespace-nowrap"
                          >
                            Enter 3D
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
