import React from 'react';
import { X, RotateCcw } from 'lucide-react';
import { MII_EXPRESSIONS } from '../game/expressions';
import { switchAudio } from '../audio/switchAudio';

interface ExpressionWheelModalProps {
  open: boolean;
  activeExpression: number;
  manualExpression: number | null;
  onSelectExpression: (index: number | null) => void;
  onClose: () => void;
}

const FX_BADGE: Record<string, string> = {
  tears: 'Tears',
  bounce: 'Bounce',
  sleep_z: 'Zzz',
  dizzy_stars: 'Stars',
  shake: 'Shake',
  sparkle: 'Sparkle',
};

export const ExpressionWheelModal: React.FC<ExpressionWheelModalProps> = ({
  open,
  activeExpression,
  manualExpression,
  onSelectExpression,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-label="Mii Expressions 0 to 45"
        className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Dynamic Mii Expressions (FFL, AFL &amp; Custom 0–45)
            </h2>
            <p className="text-xs text-slate-500">
              Active index: {activeExpression} ·{' '}
              {manualExpression === null ? 'Auto Action Sync + Blink' : 'Manual Lock'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                switchAudio.playUiClick();
                onSelectExpression(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                manualExpression === null
                  ? 'bg-sky-500 text-white border-sky-500'
                  : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Auto Sync</span>
            </button>
            <button
              type="button"
              aria-label="Close Expression Wheel"
              onClick={() => {
                switchAudio.playUiBack();
                onClose();
              }}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-5 py-2.5 bg-sky-50/60 border-b border-sky-100 flex items-center justify-between text-xs text-sky-800">
          <span>
            Hotkeys: <strong>[0]–[9]</strong> Expressions 0–9 · <strong>[Q]</strong> Use Item &amp; sync face · <strong>[`]</strong> Auto Sync
          </span>
        </div>

        <div className="p-4 overflow-y-auto mahigo-scroll space-y-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                19 Standard FFL Expressions (0–18)
              </span>
              <span className="text-[11px] text-slate-400">· Wii U / Switch / 3DS Engine</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {MII_EXPRESSIONS.filter((e) => e.category === 'FFL').map((exp) => {
                const isSelected = manualExpression === exp.index || activeExpression === exp.index;
                return (
                  <button
                    key={exp.index}
                    type="button"
                    onClick={() => {
                      switchAudio.playUiClick();
                      onSelectExpression(exp.index);
                    }}
                    className={`flex flex-col items-start p-2.5 rounded-xl border text-left transition-colors ${
                      isSelected
                        ? 'bg-sky-50 border-sky-500 text-sky-950 font-bold ring-2 ring-sky-400/30'
                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between text-[11px] font-mono-num text-slate-500 mb-0.5">
                      <span className="font-bold text-sky-700">#{exp.index}</span>
                      <span className="font-semibold text-slate-400">
                        {exp.hotkey !== undefined ? `[Key ${exp.hotkey}]` : 'FFL'}
                      </span>
                    </div>
                    <span className="text-[11px] leading-tight w-full">{exp.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-600">
                9 Miitomo AFL Expressions (19–27)
              </span>
              <span className="text-[11px] text-slate-400">· Miitomo App Engine</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {MII_EXPRESSIONS.filter((e) => e.category === 'Miitomo AFL').map((exp) => {
                const isSelected = manualExpression === exp.index || activeExpression === exp.index;
                return (
                  <button
                    key={exp.index}
                    type="button"
                    onClick={() => {
                      switchAudio.playUiClick();
                      onSelectExpression(exp.index);
                    }}
                    className={`flex flex-col items-start p-2.5 rounded-xl border text-left transition-colors ${
                      isSelected
                        ? 'bg-rose-50 border-rose-500 text-rose-950 font-bold ring-2 ring-rose-400/30'
                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between text-[11px] font-mono-num text-slate-500 mb-0.5">
                      <span className="font-bold text-rose-700">#{exp.index}</span>
                      <span className="font-semibold text-rose-400">AFL</span>
                    </div>
                    <span className="text-[11px] leading-tight w-full">{exp.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                10 Extended Miitomo AFL Expressions (28–37)
              </span>
              <span className="text-[11px] text-slate-400">· Tints &amp; 3D Head Effects</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {MII_EXPRESSIONS.filter((e) => e.category === 'Extended AFL').map((exp) => {
                const isSelected = manualExpression === exp.index || activeExpression === exp.index;
                const fxTag = exp.fx ? FX_BADGE[exp.fx] : exp.tintColor ? 'Tint' : `Base ${exp.baseIndex}`;
                return (
                  <button
                    key={exp.index}
                    type="button"
                    onClick={() => {
                      switchAudio.playUiClick();
                      onSelectExpression(exp.index);
                    }}
                    className={`flex flex-col items-start p-2.5 rounded-xl border text-left transition-colors ${
                      isSelected
                        ? 'bg-indigo-50 border-indigo-500 text-indigo-950 font-bold ring-2 ring-indigo-400/30'
                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between text-[11px] font-mono-num text-slate-500 mb-0.5">
                      <span className="font-bold text-indigo-700 flex items-center gap-1">
                        <span>#{exp.index}</span>
                        {exp.tintColor && (
                          <span
                            className="inline-block w-2 h-2 rounded-full border border-black/15"
                            style={{ backgroundColor: exp.tintColor }}
                          />
                        )}
                      </span>
                      <span className="font-semibold text-indigo-500">{fxTag}</span>
                    </div>
                    <span className="text-[11px] leading-tight w-full">{exp.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                8 Custom Expressions (38–45)
              </span>
              <span className="text-[11px] text-slate-400">· Faceless, Chuckled, Sparkle &amp; More</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {MII_EXPRESSIONS.filter((e) => e.category === 'Custom').map((exp) => {
                const isSelected = manualExpression === exp.index || activeExpression === exp.index;
                const fxTag = exp.faceless
                  ? 'No Face'
                  : exp.fx
                  ? FX_BADGE[exp.fx]
                  : exp.tintColor
                  ? 'Tint'
                  : `Base ${exp.baseIndex}`;
                return (
                  <button
                    key={exp.index}
                    type="button"
                    onClick={() => {
                      switchAudio.playUiClick();
                      onSelectExpression(exp.index);
                    }}
                    className={`flex flex-col items-start p-2.5 rounded-xl border text-left transition-colors ${
                      isSelected
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold ring-2 ring-emerald-400/30'
                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between text-[11px] font-mono-num text-slate-500 mb-0.5">
                      <span className="font-bold text-emerald-700 flex items-center gap-1">
                        <span>#{exp.index}</span>
                        {exp.tintColor && (
                          <span
                            className="inline-block w-2 h-2 rounded-full border border-black/15"
                            style={{ backgroundColor: exp.tintColor }}
                          />
                        )}
                      </span>
                      <span className="font-semibold text-emerald-600">{fxTag}</span>
                    </div>
                    <span className="text-[11px] leading-tight w-full">{exp.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
